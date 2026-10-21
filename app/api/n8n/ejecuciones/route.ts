import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { detalleDeError } from "@/lib/n8n/errores";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  n8n llama a este endpoint al terminar (o al fallar) cada ejecución, para que
  quede registrada en el Historial de la empresa.

  POST /api/n8n/ejecuciones
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "resultado": "ok" | "error",
            "detalle": "texto breve", "n8n_ejecucion_id": "opcional" }

  En lugar de automatizacion_id puede venir n8n_workflow_id: así avisa el
  workflow compartido de errores, que solo sabe qué workflow falló. Ese manda
  además "paso" (el nodo que falló) y "error", y el detalle para el Historial
  se arma acá (lib/n8n/errores.ts).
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
  })
  .refine((c) => c.automatizacion_id || c.n8n_workflow_id, {
    message: "Falta automatizacion_id o n8n_workflow_id",
  });

function secretoValido(recibido: string | null) {
  const esperado = process.env.N8N_CALLBACK_SECRET;
  if (!esperado || !recibido) return false;
  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!secretoValido(request.headers.get("x-vz-secreto"))) {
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
  const consulta = admin.from("automatizaciones_activas").select("id, empresa_id");
  const { data: automatizacion } = await (datos.data.automatizacion_id
    ? consulta.eq("id", datos.data.automatizacion_id)
    : consulta.eq("n8n_workflow_id", datos.data.n8n_workflow_id!)
  ).maybeSingle();
  if (!automatizacion) {
    return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
  }

  const fecha = new Date().toISOString();
  const { data: ejecucion, error } = await admin
    .from("ejecuciones")
    .insert({
      automatizacion_id: automatizacion.id,
      empresa_id: automatizacion.empresa_id,
      fecha,
      resultado: datos.data.resultado,
      detalle:
        datos.data.resultado === "error" && datos.data.paso
          ? detalleDeError(datos.data.paso, datos.data.error ?? "")
          : datos.data.detalle,
      n8n_ejecucion_id: datos.data.n8n_ejecucion_id || null,
    })
    .select("id")
    .single();
  if (error) {
    console.error("registrar ejecución", error);
    return Response.json({ ok: false, error: "No se pudo guardar" }, { status: 500 });
  }

  await admin
    .from("automatizaciones_activas")
    .update({ ultima_ejecucion_el: fecha })
    .eq("id", automatizacion.id);

  return Response.json({ ok: true, id: ejecucion.id }, { status: 201 });
}
