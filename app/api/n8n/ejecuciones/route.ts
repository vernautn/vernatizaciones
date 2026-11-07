import { z } from "zod";
import { anotarActividad } from "@/lib/datos/actividad";
import { cuentaVencida, detalleDeError } from "@/lib/n8n/errores";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  n8n llama a este endpoint al terminar (o al fallar) cada ejecución, para que
  quede registrada en el Historial de la empresa.

  POST /api/n8n/ejecuciones
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "resultado": "ok" | "error",
            "detalle": "texto breve", "n8n_ejecucion_id": "opcional",
            "clave": "opcional" }

  En lugar de automatizacion_id puede venir n8n_workflow_id: así avisa el
  workflow compartido de errores, que solo sabe qué workflow falló. Ese manda
  además "paso" (el nodo que falló) y "error", y el detalle para el Historial
  se arma acá (lib/n8n/errores.ts).

  clave: lo que se procesó (un mail de Facturas, un pago de Mercado Pago) y no
  se vuelve a procesar (ver /api/n8n/nuevos). claves: varias juntas, separadas
  por comas (por ejemplo, los clientes que se saludaron en una vuelta).

  Las automatizaciones que revisan cada pocos minutos (Facturas) repetirían el
  mismo error en cada vuelta: si el último registro es ese mismo error y es de
  las últimas 24 horas, se le actualiza la fecha en lugar de sumar otro.

  Si el error dice que Google o Mercado Pago dejaron de dar permiso, la
  conexión queda marcada (conexiones.vencida_el) y el panel avisa que hay que
  volver a conectarla.
*/

const Cuerpo = z
  .object({
    automatizacion_id: z.uuid().optional(),
    n8n_workflow_id: z.string().trim().min(1).max(100).optional(),
    resultado: z.enum(["ok", "error"]),
    detalle: z.string().trim().max(2000).default(""),
    paso: z.string().trim().max(200).optional(),
    error: z.string().max(5000).optional(),
    n8n_ejecucion_id: z.coerce.string().max(100).optional(),
    clave: z.string().trim().max(100).optional(),
    claves: z
      .string()
      .max(20_000)
      .optional()
      .transform((t) => (t ?? "").split(",").map((c) => c.trim()).filter(Boolean))
      .pipe(z.array(z.string().regex(/^[A-Za-z0-9_-]{1,100}$/)).max(500)),
  })
  .refine((c) => c.automatizacion_id || c.n8n_workflow_id, {
    message: "Falta automatizacion_id o n8n_workflow_id",
  });

const UN_DIA = 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  if (!secretoValido(request)) {
    return Response.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ ok: false, error: "El cuerpo tiene que ser JSON" }, { status: 400 });
  }
  const datos = Cuerpo.safeParse(json);
  if (!datos.success) {
    return Response.json(
      { ok: false, error: "Datos inválidos", detalle: z.treeifyError(datos.error) },
      { status: 400 },
    );
  }

  const admin = supabaseAdmin();
  const consulta = admin.from("automatizaciones_activas").select("id, empresa_id, tipo");
  const { data: automatizacion } = await (datos.data.automatizacion_id
    ? consulta.eq("id", datos.data.automatizacion_id)
    : consulta.eq("n8n_workflow_id", datos.data.n8n_workflow_id!)
  ).maybeSingle();
  if (!automatizacion) {
    return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
  }

  const fecha = new Date().toISOString();
  const detalle =
    datos.data.resultado === "error" && datos.data.paso
      ? detalleDeError(automatizacion.tipo, datos.data.paso, datos.data.error ?? "")
      : datos.data.detalle;
  const n8nEjecucionId = datos.data.n8n_ejecucion_id || null;

  const vistos = [...new Set([datos.data.clave, ...datos.data.claves].filter((c): c is string => Boolean(c)))];
  if (vistos.length > 0) {
    const { error } = await admin
      .from("elementos_vistos")
      .upsert(
        vistos.map((clave) => ({ automatizacion_id: automatizacion.id, clave })),
        { ignoreDuplicates: true },
      );
    if (error) console.error("marcar como visto", error);
  }

  let id: string | null = null;
  if (datos.data.resultado === "error") {
    const { data: ultima } = await admin
      .from("ejecuciones")
      .select("id, resultado, detalle, fecha")
      .eq("automatizacion_id", automatizacion.id)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle();
    const repetido =
      ultima?.resultado === "error" &&
      ultima.detalle === detalle &&
      Date.now() - Date.parse(ultima.fecha) < UN_DIA;
    if (repetido) {
      await admin.from("ejecuciones").update({ fecha, n8n_ejecucion_id: n8nEjecucionId }).eq("id", ultima.id);
      id = ultima.id;
    }
  }

  if (!id) {
    const { data: ejecucion, error } = await admin
      .from("ejecuciones")
      .insert({
        automatizacion_id: automatizacion.id,
        empresa_id: automatizacion.empresa_id,
        fecha,
        resultado: datos.data.resultado,
        detalle,
        n8n_ejecucion_id: n8nEjecucionId,
      })
      .select("id")
      .single();
    if (error) {
      console.error("registrar ejecución", error);
      return Response.json({ ok: false, error: "No se pudo guardar" }, { status: 500 });
    }
    id = ejecucion.id;
  }

  await admin
    .from("automatizaciones_activas")
    .update({ ultima_ejecucion_el: fecha })
    .eq("id", automatizacion.id);

  const vencida = datos.data.resultado === "error" ? cuentaVencida(datos.data.error ?? "") : null;
  if (vencida) {
    const { data: marcada, error } = await admin
      .from("conexiones")
      .update({ vencida_el: fecha })
      .eq("empresa_id", automatizacion.empresa_id)
      .eq("proveedor", vencida)
      .is("vencida_el", null)
      .select("proveedor");
    if (error) console.error("marcar conexión vencida", error);
    // Se anota una sola vez, cuando se detecta (no en cada falla siguiente).
    if (marcada?.length) {
      await anotarActividad(
        { empresaId: automatizacion.empresa_id },
        "vencio",
        `${vencida === "google" ? "Google" : "Mercado Pago"} dejó de darnos permiso: hay que volver a conectar la cuenta.`,
      );
    }
  }

  return Response.json({ ok: true, id }, { status: 201 });
}
