import { z } from "zod";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  n8n avisa lo que respondió en una conversación (Respuestas con IA), para que
  la próxima respuesta tenga el contexto completo. Con entrante_id, además, la
  clasificación del mensaje que llegó (para la bandeja de mensajes del panel):
  si hace falta una persona, si el cliente está disconforme, qué quiere y por qué
  se derivó. Sin texto (no se le pudo responder al cliente), solo la clasificación.

  POST /api/n8n/mensajes
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "canal": "whatsapp",
            "contacto": "5491155550000", "texto": "…",
            "entrante_id": "<uuid>", "derivar": true, "insatisfecho": false,
            "categoria": "pedido", "motivo": "…" }
*/

/** n8n puede mandar los sí/no como texto ("true", "false") o vacíos. */
const siNo = z.preprocess((v) => (v === "true" ? true : v === "false" ? false : v === "" || v === null ? undefined : v), z.boolean().optional());
const CATEGORIAS = ["presupuesto", "pedido", "turno", "reclamo", "consulta", "otra"] as const;

const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  canal: z.enum(["whatsapp", "instagram", "messenger"]),
  contacto: z.string().trim().min(1).max(100),
  texto: z.preprocess((v) => (v === null || v === undefined ? "" : v), z.string().trim().max(5000)),
  // El id que le dio Meta a la respuesta (para marcarla si después avisa que no la entregó).
  mensaje_id: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : undefined), z.string().max(200).optional()),
  entrante_id: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.uuid().optional()),
  derivar: siNo,
  insatisfecho: siNo,
  categoria: z.preprocess((v) => (CATEGORIAS.includes(v as never) ? v : undefined), z.enum(CATEGORIAS).optional()),
  motivo: z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, 300) : undefined), z.string().optional()),
  // Qué tan probable es que termine en una venta (0 a 100), según la IA.
  puntaje: z.preprocess((v) => {
    const n = Number(v);
    return v === "" || v === null || v === undefined || !Number.isFinite(n) ? undefined : Math.round(n);
  }, z.number().int().min(0).max(100).optional()),
});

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
  const d = datos.data;
  if (!d.texto && !d.entrante_id) {
    return Response.json({ ok: false, error: "Falta el texto de la respuesta" }, { status: 400 });
  }

  const admin = supabaseAdmin();
  const { data: automatizacion } = await admin
    .from("automatizaciones_activas")
    .select("id, empresa_id")
    .eq("id", d.automatizacion_id)
    .maybeSingle();
  if (!automatizacion) {
    return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
  }

  if (d.texto) {
    const { error } = await admin.from("mensajes").insert({
      empresa_id: automatizacion.empresa_id,
      automatizacion_id: automatizacion.id,
      canal: d.canal,
      contacto: d.contacto,
      direccion: "saliente",
      texto: d.texto,
      mensaje_id: d.mensaje_id ?? null,
    });
    // 23505: ese id ya estaba guardado (n8n reintentó el aviso).
    if (error && error.code !== "23505") {
      console.error("guardar mensaje saliente", error);
      return Response.json({ ok: false, error: "No se pudo guardar" }, { status: 500 });
    }
  }

  // La clasificación va en el mensaje que llegó, siempre de la misma empresa y conversación.
  if (d.entrante_id) {
    const { error: errorClasificacion } = await admin
      .from("mensajes")
      .update({
        derivar: d.derivar ?? null,
        insatisfecho: d.insatisfecho ?? null,
        categoria: d.categoria ?? null,
        motivo: d.motivo || null,
        puntaje: d.puntaje ?? null,
      })
      .eq("id", d.entrante_id)
      .eq("empresa_id", automatizacion.empresa_id)
      .eq("canal", d.canal)
      .eq("contacto", d.contacto)
      .eq("direccion", "entrante");
    // La respuesta ya quedó guardada: si falla la clasificación, solo se pierde eso.
    if (errorClasificacion) console.error("guardar la clasificación del mensaje", errorClasificacion);
  }
  return Response.json({ ok: true }, { status: 201 });
}
