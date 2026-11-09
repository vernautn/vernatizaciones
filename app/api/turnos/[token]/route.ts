import type { NextRequest } from "next/server";
import { z } from "zod";
import { dentroDelLimite } from "@/lib/limites";
import { horariosDe } from "@/lib/reservas/servidor";
import { buscarTurno, cambiarTurno } from "@/lib/turnos/servidor";

/*
  El link de cada turno (app/turno): el cliente confirma que va, lo cambia de
  día u hora o lo cancela. Es público: el token del link (firmado con el mail
  del cliente, lib/turnos/token.ts) identifica al turno.

  GET  /api/turnos/<token> → { ok, dias: [{ fecha, horas }] } (para cambiarlo)
  POST /api/turnos/<token>   { accion: "confirmar" | "cancelar" | "cambiar",
                               fecha?, hora? } → { ok, estado, link? }
*/

const Pedido = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("confirmar") }),
  z.object({ accion: z.literal("cancelar") }),
  z.object({
    accion: z.literal("cambiar"),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    hora: z.string().regex(/^\d{2}:\d{2}$/),
  }),
]);

const DIEZ_MINUTOS = 10 * 60_000;

function ipDe(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

const responder = (estado: string, codigo: number, extra: Record<string, unknown> = {}) =>
  Response.json({ ok: codigo < 300, estado, ...extra }, { status: codigo, headers: { "cache-control": "no-store" } });

export async function GET(request: NextRequest, ctx: RouteContext<"/api/turnos/[token]">) {
  const { token } = await ctx.params;
  if (!dentroDelLimite(`turno-horarios:${ipDe(request)}`, 30, DIEZ_MINUTOS)) return responder("demasiados", 429);
  try {
    const encontrado = await buscarTurno(token);
    if (!encontrado || encontrado.turno.cancelado || encontrado.turno.pasado) return responder("no-disponible", 404);
    return responder("ok", 200, { dias: await horariosDe(encontrado.pagina) });
  } catch (e) {
    console.error("turnos (horarios)", e);
    return responder("error", 503);
  }
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/turnos/[token]">) {
  const { token } = await ctx.params;
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return responder("invalido", 400);
  }
  const datos = Pedido.safeParse(json);
  if (!datos.success) return responder("invalido", 400);
  // Por IP y por link: nadie puede usar un link para mover un turno de un lado a otro sin parar.
  if (!dentroDelLimite(`turno:${ipDe(request)}`, 10, DIEZ_MINUTOS)) return responder("demasiados", 429);
  if (!dentroDelLimite(`turno-link:${token}`, 5, DIEZ_MINUTOS)) return responder("demasiados", 429);

  try {
    const d = datos.data;
    const r = await cambiarTurno(token, d.accion, d.accion === "cambiar" ? { fecha: d.fecha, hora: d.hora } : undefined);
    const bien = r.resultado === "confirmado" || r.resultado === "cancelado" || r.resultado === "cambiado";
    return responder(r.resultado, bien ? 200 : r.resultado === "ocupado" ? 409 : 400, r.link ? { link: r.link } : {});
  } catch (e) {
    console.error("turnos (cambiar)", e);
    return responder("error", 503);
  }
}
