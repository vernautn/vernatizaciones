import { z } from "zod";
import { leerConexionInstagram } from "@/lib/instagram/conexion";
import { guardarCredencialInstagram } from "@/lib/n8n/credenciales";
import { nombreEmpresa } from "@/lib/datos/contexto";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  El permiso de Instagram dura 60 días. El workflow de Respuestas con IA por
  Instagram lo renueva cada semana y manda acá el nuevo, que se guarda en la
  misma credencial de n8n (así el workflow no cambia).

  POST /api/n8n/instagram/token
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "token": "…" }
*/

const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  token: z.string().trim().min(20).max(2000),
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
    return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
  }
  const conexion = await leerConexionInstagram(automatizacion.empresa_id);
  if (!conexion.conectada || !conexion.credencial) {
    return Response.json({ ok: false, error: "La empresa no tiene Instagram conectado" }, { status: 409 });
  }

  try {
    const credencial = await guardarCredencialInstagram({
      empresa: await nombreEmpresa(automatizacion.empresa_id),
      empresaId: automatizacion.empresa_id,
      token: datos.data.token,
      previa: conexion.credencial,
    });
    // Si la credencial ya no existía en n8n, se creó otra: hay que anotarla.
    if (credencial !== conexion.credencial) {
      await supabaseAdmin()
        .from("conexiones")
        .update({ n8n_credencial: credencial })
        .eq("empresa_id", automatizacion.empresa_id)
        .eq("proveedor", "instagram");
    }
  } catch (e) {
    console.error("renovar el permiso de Instagram", e);
    return Response.json({ ok: false, error: "No se pudo guardar" }, { status: 502 });
  }
  return Response.json({ ok: true });
}
