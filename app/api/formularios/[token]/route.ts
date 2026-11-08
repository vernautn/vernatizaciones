import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guardarEventoPendiente } from "@/lib/n8n/mantenimiento";
import { ejecutarAhora, usaMotor } from "@/lib/n8n/motor";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  Recibe los contactos del formulario de la web de cada empresa («Seguimiento
  de clientes nuevos») y se los pasa a su workflow de n8n. Es público: el
  token del link identifica a la automatización.

  POST /api/formularios/<token>
  Acepta un formulario HTML común (campos nombre, email, telefono, mensaje) o
  JSON. Un formulario HTML vuelve a la página «Gracias»; JSON responde JSON.
  El campo «sitio_web» es una trampa para robots: una persona no lo ve y lo
  deja vacío; si llega completo, se responde como si hubiera salido bien.

  Si n8n no responde, el contacto no se pierde: queda en eventos_pendientes y
  el mantenimiento se lo vuelve a mandar (lib/n8n/mantenimiento.ts). A la
  persona se le dice que lo recibimos, porque es así.
*/

const Contacto = z.object({
  nombre: z.string().trim().min(1).max(120),
  email: z.string().trim().max(200).pipe(z.email()),
  telefono: z.string().trim().max(40).default(""),
  mensaje: z.string().trim().max(3000).default(""),
  recomendado_por: z.string().trim().max(120).default(""),
});

// Para que una web pueda mandarlo con fetch desde otro dominio.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

type Estado = "ok" | "invalido" | "no-disponible" | "error";

export async function POST(request: NextRequest, ctx: RouteContext<"/api/formularios/[token]">) {
  const { token } = await ctx.params;
  const esJson = (request.headers.get("content-type") ?? "").includes("application/json");

  function responder(estado: Estado, codigo: number) {
    if (esJson) return Response.json({ ok: estado === "ok", estado }, { status: codigo, headers: CORS });
    const url = new URL("/formulario-enviado", request.nextUrl.origin);
    if (estado !== "ok") url.searchParams.set("estado", estado);
    const volver = request.headers.get("referer");
    if (volver && /^https?:\/\//.test(volver)) url.searchParams.set("volver", volver);
    return NextResponse.redirect(url, 303);
  }

  let campos: Record<string, unknown>;
  try {
    campos = esJson ? await request.json() : Object.fromEntries(await request.formData());
  } catch {
    return responder("invalido", 400);
  }
  if (!campos || typeof campos !== "object") return responder("invalido", 400);

  if (String(campos.sitio_web ?? "").trim()) return responder("ok", 200);

  const datos = Contacto.safeParse({
    nombre: campos.nombre,
    email: campos.email,
    telefono: campos.telefono ?? undefined,
    mensaje: campos.mensaje ?? undefined,
    recomendado_por: campos.recomendado_por ?? undefined,
  });
  if (!datos.success) return responder("invalido", 400);

  if (!/^[a-f0-9]{32}$/.test(token)) return responder("no-disponible", 404);
  const { data: automatizacion } = await supabaseAdmin()
    .from("automatizaciones_activas")
    .select("id, empresa_id, tipo, estado")
    .eq("token_formulario", token)
    .maybeSingle();
  if (
    !automatizacion ||
    automatizacion.tipo !== "seguimiento-clientes" ||
    automatizacion.estado !== "activa" ||
    !usaMotor(automatizacion.tipo)
  ) {
    return responder("no-disponible", 404);
  }

  try {
    await ejecutarAhora(automatizacion.id, datos.data);
  } catch (e) {
    console.error("formulario web: queda esperando", e);
    const guardado = await guardarEventoPendiente({
      empresaId: automatizacion.empresa_id,
      automatizacionId: automatizacion.id,
      origen: "formulario",
      datos: datos.data,
      error: e,
    });
    if (!guardado) return responder("error", 503);
  }
  return responder("ok", 200);
}
