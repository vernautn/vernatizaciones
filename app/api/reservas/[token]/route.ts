import type { NextRequest } from "next/server";
import { z } from "zod";
import { anotarEnEspera, buscarPaginaReservas, dentroDelLimite, horariosDe, reservarTurno } from "@/lib/reservas/servidor";

/*
  La página de reservas de cada empresa («Reserva de turnos», app/reservar).
  Es pública: el token del link identifica a la automatización.

  GET  /api/reservas/<token> → { ok, dias: [{ fecha, horas }] } (los turnos libres)
  POST /api/reservas/<token>   { fecha, hora, servicio, nombre, mail, telefono,
                                 comentario, sitio_web } → { ok, estado }
  POST /api/reservas/<token>   { accion: "espera", fecha, servicio, nombre, mail,
                                 telefono, sitio_web } → { ok, estado }
                               (lista de espera de ese día)
  «sitio_web» es una trampa para robots: una persona no lo ve y lo deja vacío;
  si llega completo, se responde como si hubiera salido bien.
*/

const Turno = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hora: z.string().regex(/^\d{2}:\d{2}$/),
  servicio: z.string().trim().max(120).default(""),
  nombre: z.string().trim().min(1).max(120),
  mail: z.string().trim().max(200).pipe(z.email()),
  telefono: z.string().trim().max(40).default(""),
  comentario: z.string().trim().max(500).default(""),
});

const Espera = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  servicio: z.string().trim().max(120).default(""),
  nombre: z.string().trim().min(1).max(120),
  mail: z.string().trim().max(200).pipe(z.email()),
  telefono: z.string().trim().max(40).default(""),
});

const DIEZ_MINUTOS = 10 * 60_000;
const UN_DIA = 24 * 60 * 60_000;

function ipDe(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

const responder = (estado: string, codigo: number, extra: Record<string, unknown> = {}) =>
  Response.json({ ok: codigo < 300, estado, ...extra }, { status: codigo, headers: { "cache-control": "no-store" } });

export async function GET(request: NextRequest, ctx: RouteContext<"/api/reservas/[token]">) {
  const { token } = await ctx.params;
  if (!dentroDelLimite(`horarios:${ipDe(request)}`, 60, DIEZ_MINUTOS)) return responder("demasiados", 429);
  const pagina = await buscarPaginaReservas(token);
  if (!pagina) return responder("no-disponible", 404);
  try {
    return responder("ok", 200, { dias: await horariosDe(pagina) });
  } catch (e) {
    console.error("reservas (horarios)", e);
    return responder("error", 503);
  }
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/reservas/[token]">) {
  const { token } = await ctx.params;
  let campos: Record<string, unknown>;
  try {
    campos = await request.json();
  } catch {
    return responder("invalido", 400);
  }
  if (!campos || typeof campos !== "object") return responder("invalido", 400);
  const espera = campos.accion === "espera";
  if (String(campos.sitio_web ?? "").trim()) return responder(espera ? "anotado" : "reservado", 200);
  if (espera) return anotar(request, token, campos);

  const datos = Turno.safeParse(campos);
  if (!datos.success) return responder("invalido", 400);

  const ip = ipDe(request);
  if (!dentroDelLimite(`reservar:${ip}`, 5, DIEZ_MINUTOS)) return responder("demasiados", 429);
  const pagina = await buscarPaginaReservas(token);
  if (!pagina) return responder("no-disponible", 404);
  // Un mismo mail no puede sacar más de 3 turnos por día en la misma página.
  if (!dentroDelLimite(`mail:${pagina.id}:${datos.data.mail.toLowerCase()}`, 3, UN_DIA)) {
    return responder("limite-mail", 429);
  }

  try {
    const resultado = await reservarTurno(pagina, datos.data);
    if (resultado === "reservado") return responder(resultado, 200);
    return responder(resultado, resultado === "ocupado" ? 409 : 400);
  } catch (e) {
    console.error("reservas (reservar)", e);
    return responder("error", 503);
  }
}

/** La lista de espera: los mismos límites que las reservas (por IP y por mail). */
async function anotar(request: NextRequest, token: string, campos: Record<string, unknown>) {
  const datos = Espera.safeParse(campos);
  if (!datos.success) return responder("invalido", 400);
  const ip = ipDe(request);
  if (!dentroDelLimite(`espera:${ip}`, 5, DIEZ_MINUTOS)) return responder("demasiados", 429);
  const pagina = await buscarPaginaReservas(token);
  if (!pagina) return responder("no-disponible", 404);
  if (!dentroDelLimite(`espera-mail:${pagina.id}:${datos.data.mail.toLowerCase()}`, 3, UN_DIA)) return responder("limite-mail", 429);
  try {
    const resultado = await anotarEnEspera(pagina, { ...datos.data, mail: datos.data.mail.toLowerCase() });
    return responder(resultado, resultado === "anotado" ? 200 : 400);
  } catch (e) {
    console.error("reservas (lista de espera)", e);
    return responder("error", 503);
  }
}
