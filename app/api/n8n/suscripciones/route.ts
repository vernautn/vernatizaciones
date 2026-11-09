import { z } from "zod";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { suscripcionesDe } from "@/lib/suscripciones/servidor";

/*
  Antes de mandar mails promocionales (campañas, cumpleaños, reseñas…), n8n
  pide para cada destinatario el link de baja y si ya se dio de baja (a esos
  no se les escribe). Ver lib/suscripciones/servidor.ts.

  POST /api/n8n/suscripciones
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "mails": "a@x.com,b@y.com" }
  Resp.:  { "ok": true, "links": { "a@x.com": "https://…/baja/…" }, "bajas": ["b@y.com"] }
*/

const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  mails: z.preprocess((v) => (Array.isArray(v) ? v.join(",") : (v ?? "")), z.string().max(200_000)),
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
    return Response.json({ ok: false, error: "Datos inválidos" }, { status: 400 });
  }
  const { data: automatizacion } = await supabaseAdmin()
    .from("automatizaciones_activas")
    .select("empresa_id")
    .eq("id", datos.data.automatizacion_id)
    .maybeSingle();
  if (!automatizacion) {
    return Response.json({ ok: false, error: "No encontrada" }, { status: 404 });
  }
  try {
    const r = await suscripcionesDe(automatizacion.empresa_id, datos.data.mails.split(","));
    return Response.json({ ok: true, ...r });
  } catch (e) {
    console.error("suscripciones", e);
    return Response.json({ ok: false, error: "No se pudo leer" }, { status: 500 });
  }
}
