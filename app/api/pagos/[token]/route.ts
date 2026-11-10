import type { NextRequest } from "next/server";
import { z } from "zod";
import { dentroDelLimite } from "@/lib/limites";
import { decidirPago } from "@/lib/pagos-proveedores/servidor";

/*
  Lo que decide quien aprueba o quien paga, desde la página de «Pagos a
  proveedores» (app/pagos). Es pública: el link firmado identifica a la persona
  (ver lib/pagos-proveedores). Nada se paga: se anota en la planilla.

  POST /api/pagos/<token>
    { accion: "aprobar", clave }
    { accion: "rechazar", clave, motivo }
    { accion: "pagar", clave, fecha: "AAAA-MM-DD", medio, operacion }
  → { ok, estado }
  «sitio_web» es una trampa para robots: una persona no lo ve y lo deja vacío.
*/

const CLAVE = z.string().regex(/^\d{1,6}-[0-9a-f]{8}$/);
const unTexto = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo)
    .transform((t) => t.replace(/\s+/g, " "));
const Pedido = z.discriminatedUnion("accion", [
  z.object({ accion: z.literal("aprobar"), clave: CLAVE }),
  z.object({ accion: z.literal("rechazar"), clave: CLAVE, motivo: unTexto(300).pipe(z.string().min(1)) }),
  z.object({
    accion: z.literal("pagar"),
    clave: CLAVE,
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    medio: unTexto(60).default(""),
    operacion: unTexto(60).default(""),
  }),
]);

const DIEZ_MINUTOS = 10 * 60_000;

function ipDe(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

const responder = (estado: string, codigo: number) =>
  Response.json({ ok: codigo < 300, estado }, { status: codigo, headers: { "cache-control": "no-store" } });

/** Una fecha que existe y no es del futuro (hora de Argentina). */
function fechaDePagoValida(f: string) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const d = new Date(`${f}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f && f <= hoy;
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/pagos/[token]">) {
  const { token } = await ctx.params;
  let campos: Record<string, unknown>;
  try {
    campos = await request.json();
  } catch {
    return responder("invalido", 400);
  }
  if (!campos || typeof campos !== "object") return responder("invalido", 400);
  if (String(campos.sitio_web ?? "").trim()) return responder("no-disponible", 404);

  const datos = Pedido.safeParse(campos);
  if (!datos.success) return responder("invalido", 400);
  if (datos.data.accion === "pagar" && !fechaDePagoValida(datos.data.fecha)) return responder("invalido", 400);
  if (!dentroDelLimite(`pagos-decidir:${ipDe(request)}`, 30, DIEZ_MINUTOS)) return responder("demasiados", 429);

  try {
    const estado = await decidirPago(token, datos.data);
    if (estado === "aprobada" || estado === "rechazada" || estado === "pagada") return responder(estado, 200);
    return responder(estado, estado === "no-disponible" || estado === "no-existe" ? 404 : 409);
  } catch (e) {
    console.error("pagos a proveedores (decidir)", e);
    return responder("error", 503);
  }
}
