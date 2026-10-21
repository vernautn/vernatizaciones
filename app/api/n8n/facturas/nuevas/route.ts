import { z } from "zod";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  La automatización de facturas manda los ids de los mails que encontró en
  Gmail y este endpoint devuelve los que todavía no procesó (en el mismo orden).
  Un mail queda procesado cuando su resultado llega a /api/n8n/ejecuciones con
  mensaje_id.

  POST /api/n8n/facturas/nuevas
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "mensajes": "id1,id2,id3" }
  Resp.:  { "nuevas": ["id2", "id3"] }
*/

const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  mensajes: z
    .string()
    .max(20_000)
    .transform((texto) => texto.split(",").map((id) => id.trim()).filter(Boolean))
    .pipe(z.array(z.string().regex(/^[A-Za-z0-9_-]{1,100}$/)).max(200)),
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
  const { automatizacion_id, mensajes } = datos.data;
  if (mensajes.length === 0) return Response.json({ ok: true, nuevas: [] });

  const { data: vistas, error } = await supabaseAdmin()
    .from("facturas_vistas")
    .select("mensaje_id")
    .eq("automatizacion_id", automatizacion_id)
    .in("mensaje_id", mensajes);
  if (error) {
    console.error("facturas nuevas", error);
    return Response.json({ ok: false, error: "No se pudo consultar" }, { status: 500 });
  }

  const yaVistas = new Set((vistas ?? []).map((v) => v.mensaje_id));
  return Response.json({ ok: true, nuevas: [...new Set(mensajes)].filter((id) => !yaVistas.has(id)) });
}
