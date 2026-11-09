import { z } from "zod";
import { agruparReclamos, DIAS_PARA_AGRUPAR, type MensajeReclamo } from "@/lib/mensajes/reclamos";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  «Reclamos de clientes» suma a su planilla los reclamos que llegan por
  WhatsApp e Instagram: los mensajes que la IA de las Respuestas con IA marcó
  como reclamo o de un cliente disconforme (los guarda /api/n8n/mensajes).
  Los mensajes seguidos de una misma persona son un solo reclamo
  (lib/mensajes/reclamos.ts). Solo para esa automatización.

  POST /api/n8n/reclamos
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>" }
  Resp.:  { "reclamos": [{ "id", "canal", "contacto", "nombre", "texto", "fecha" }] }
*/

const Cuerpo = z.object({ automatizacion_id: z.uuid() });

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

  const admin = supabaseAdmin();
  const { data: automatizacion } = await admin
    .from("automatizaciones_activas")
    .select("empresa_id, tipo")
    .eq("id", datos.data.automatizacion_id)
    .maybeSingle();
  if (!automatizacion || automatizacion.tipo !== "reclamos") {
    return Response.json({ ok: false, error: "No encontrada" }, { status: 404 });
  }

  const ahora = Date.now();
  const { data, error } = await admin
    .from("mensajes")
    .select("id, canal, contacto, nombre, texto, fecha")
    .eq("empresa_id", automatizacion.empresa_id)
    .eq("direccion", "entrante")
    .or("categoria.eq.reclamo,insatisfecho.is.true")
    .gte("fecha", new Date(ahora - DIAS_PARA_AGRUPAR * 86400_000).toISOString())
    .order("fecha", { ascending: true })
    .limit(1000);
  if (error) {
    console.error("reclamos por mensajes", error);
    return Response.json({ ok: false, error: "No se pudo leer" }, { status: 500 });
  }
  const reclamos = agruparReclamos((data ?? []) as MensajeReclamo[], ahora);
  return Response.json({ ok: true, reclamos }, { headers: { "cache-control": "no-store" } });
}
