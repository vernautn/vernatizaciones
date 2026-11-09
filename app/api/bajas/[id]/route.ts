import type { NextRequest } from "next/server";
import { dentroDelLimite } from "@/lib/limites";
import { cambiarSuscripcion } from "@/lib/suscripciones/servidor";

/*
  La página de baja de los mails promocionales (app/baja). Es pública: el id
  del link (al azar, sin el mail) identifica a la suscripción. Darse de baja
  pide tocar un botón (no alcanza con abrir el link: algunos correos abren
  los links solos para revisarlos).

  POST /api/bajas/<id>   { "baja": true | false } → { ok, estado }
*/

const DIEZ_MINUTOS = 10 * 60_000;

export async function POST(request: NextRequest, ctx: RouteContext<"/api/bajas/[id]">) {
  const { id } = await ctx.params;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  const responder = (estado: string, codigo: number) =>
    Response.json({ ok: codigo < 300, estado }, { status: codigo, headers: { "cache-control": "no-store" } });
  if (!dentroDelLimite(`baja:${ip}`, 20, DIEZ_MINUTOS)) return responder("demasiados", 429);
  let baja: unknown;
  try {
    baja = ((await request.json()) as { baja?: unknown })?.baja;
  } catch {
    return responder("invalido", 400);
  }
  if (typeof baja !== "boolean") return responder("invalido", 400);
  try {
    const cambiada = await cambiarSuscripcion(id, baja);
    return cambiada ? responder(baja ? "baja" : "alta", 200) : responder("no-existe", 404);
  } catch (e) {
    console.error("bajas", e);
    return responder("error", 503);
  }
}
