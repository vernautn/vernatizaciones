import type { NextRequest } from "next/server";
import { z } from "zod";
import { dentroDelLimite } from "@/lib/limites";
import { responderPresupuesto } from "@/lib/presupuestos/servidor";

/*
  La respuesta del cliente a un presupuesto (la página app/presupuesto). Es
  pública: el link firmado identifica al presupuesto (ver lib/presupuestos).

  POST /api/presupuestos/<token>  { respuesta: "aceptar" | "rechazar", comentario, sitio_web }
                                 → { ok, estado }
  «sitio_web» es una trampa para robots: una persona no lo ve y lo deja vacío.
*/

const Respuesta = z.object({
  respuesta: z.enum(["aceptar", "rechazar"]),
  comentario: z.string().trim().max(500).default(""),
});

const DIEZ_MINUTOS = 10 * 60_000;

function ipDe(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

const responder = (estado: string, codigo: number) =>
  Response.json({ ok: codigo < 300, estado }, { status: codigo, headers: { "cache-control": "no-store" } });

export async function POST(request: NextRequest, ctx: RouteContext<"/api/presupuestos/[token]">) {
  const { token } = await ctx.params;
  let campos: Record<string, unknown>;
  try {
    campos = await request.json();
  } catch {
    return responder("invalido", 400);
  }
  if (!campos || typeof campos !== "object") return responder("invalido", 400);
  if (String(campos.sitio_web ?? "").trim()) return responder("no-disponible", 404);

  const datos = Respuesta.safeParse(campos);
  if (!datos.success) return responder("invalido", 400);
  if (!dentroDelLimite(`presupuesto-responder:${ipDe(request)}`, 10, DIEZ_MINUTOS)) return responder("demasiados", 429);

  try {
    const estado = await responderPresupuesto(token, datos.data.respuesta, datos.data.comentario);
    if (estado === "aceptado" || estado === "rechazado") return responder(estado, 200);
    return responder(estado, estado === "no-disponible" ? 404 : 409);
  } catch (e) {
    console.error("presupuestos (responder)", e);
    return responder("error", 503);
  }
}
