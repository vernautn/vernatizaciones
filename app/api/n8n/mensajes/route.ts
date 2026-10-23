import { z } from "zod";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  n8n avisa lo que respondió en una conversación (Respuestas con IA), para que
  la próxima respuesta tenga el contexto completo.

  POST /api/n8n/mensajes
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "canal": "whatsapp",
            "contacto": "5491155550000", "texto": "…" }
*/

const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  canal: z.enum(["whatsapp", "instagram"]),
  contacto: z.string().trim().min(1).max(100),
  texto: z.string().trim().min(1).max(5000),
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

  const admin = supabaseAdmin();
  const { data: automatizacion } = await admin
    .from("automatizaciones_activas")
    .select("id, empresa_id")
    .eq("id", datos.data.automatizacion_id)
    .maybeSingle();
  if (!automatizacion) {
    return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
  }

  const { error } = await admin.from("mensajes").insert({
    empresa_id: automatizacion.empresa_id,
    automatizacion_id: automatizacion.id,
    canal: datos.data.canal,
    contacto: datos.data.contacto,
    direccion: "saliente",
    texto: datos.data.texto,
  });
  if (error) {
    console.error("guardar mensaje saliente", error);
    return Response.json({ ok: false, error: "No se pudo guardar" }, { status: 500 });
  }
  return Response.json({ ok: true }, { status: 201 });
}
