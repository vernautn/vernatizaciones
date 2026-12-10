"use server";

/*
  Devoluciones de Mercado Pago con aprobación humana (etapa 6b, módulo 2).
  Nada se devuelve solo: alguien de la empresa pide la devolución (queda
  «pendiente») y alguien la aprueba explícitamente. Recién ahí la web le pide
  a n8n («Devoluciones de Mercado Pago») que la haga, con el id del pedido
  como clave de idempotencia: si se corta y se reintenta, Mercado Pago no
  devuelve dos veces. La web y n8n revisan, cada uno por su lado, que el pago
  sea de la cuenta conectada, esté aprobado y que el monto no pase lo que
  queda por devolver. Todo queda en el registro de actividad y el Historial.
*/

import "server-only";
import { z } from "zod";
import { pesos } from "@/lib/formato";
import { consultarMotor } from "@/lib/n8n/motor";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { anotarActividad } from "./actividad";
import { contexto } from "./contexto";
import type { PagoDevolvible, Resultado } from "./tipos";

const SIN_SESION = { ok: false, error: "Tu sesión se cerró. Volvé a ingresar." } as const;
const SIN_AUTOMATIZACION = {
  ok: false,
  error: "Para devolver pagos, «Devoluciones de Mercado Pago» tiene que estar activa y funcionando.",
} as const;
const SIN_MOTOR = {
  ok: false,
  error: "No pudimos hablar con Mercado Pago en este momento. Probá de nuevo en un rato.",
} as const;
const NO_CONFIRMADA =
  "No pudimos confirmar si Mercado Pago la hizo. Volvé a aprobarla en unos minutos: con el mismo pedido no se devuelve dos veces.";
/** Si un intento quedó colgado más de esto, se puede volver a aprobar (es seguro: misma clave). */
const COLGADA_MS = 2 * 60_000;

const PagoRespuesta = z.object({
  id: z.string(),
  estado: z.string(),
  monto: z.number(),
  devuelto: z.number(),
  devolvible: z.number(),
  cliente: z.string(),
  mail: z.string(),
  fecha: z.string(),
  medio: z.string(),
  descripcion: z.string(),
});
const RespuestaVer = z.object({ ok: z.boolean(), motivo: z.string().optional(), pago: PagoRespuesta.optional() });
const RespuestaDevolver = z.object({
  ok: z.boolean(),
  motivo: z.string().optional(),
  devolucion: z.object({ id: z.string(), monto: z.number(), estado: z.string() }).optional(),
});

const NumeroDeOperacion = z
  .string()
  .transform((t) => t.replace(/[\s.]/g, ""))
  .pipe(z.string().regex(/^\d{1,20}$/, "El número de operación son solo números."));

/** La automatización de devoluciones de la empresa, si está funcionando. */
async function automatizacionDe(empresaId: string) {
  const { data } = await supabaseAdmin()
    .from("automatizaciones_activas")
    .select("id, estado, n8n_workflow_id")
    .eq("empresa_id", empresaId)
    .eq("tipo", "devoluciones-mercadopago")
    .neq("estado", "eliminada")
    .maybeSingle();
  return data?.estado === "activa" && data.n8n_workflow_id ? data : null;
}

async function verPago(automatizacionId: string, pagoId: string) {
  return RespuestaVer.parse(await consultarMotor(automatizacionId, { accion: "ver", pago: pagoId }, 30_000));
}

export async function verPagoParaDevolver(
  numero: string,
): Promise<Resultado & { pago?: PagoDevolvible }> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const pagoId = NumeroDeOperacion.safeParse(numero);
  if (!pagoId.success) return { ok: false, error: "El número de operación son solo números." };
  const auto = await automatizacionDe(ctx.empresaId);
  if (!auto) return SIN_AUTOMATIZACION;

  let r;
  try {
    r = await verPago(auto.id, pagoId.data);
  } catch (e) {
    console.error("verPagoParaDevolver", e);
    return SIN_MOTOR;
  }
  if (!r.ok || !r.pago) return { ok: false, error: r.motivo ?? "No encontramos ese pago." };
  return { ok: true, pago: r.pago };
}

const Pedido = z.object({
  pagoId: NumeroDeOperacion,
  monto: z.number().positive().max(1_000_000_000).transform((n) => Math.round(n * 100) / 100),
  motivo: z.string().trim().max(300),
});

export async function pedirDevolucion(datos: { pagoId: string; monto: number; motivo: string }): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const pedido = Pedido.safeParse(datos);
  if (!pedido.success) return { ok: false, error: "Revisá el número de operación y el monto." };
  const auto = await automatizacionDe(ctx.empresaId);
  if (!auto) return SIN_AUTOMATIZACION;

  // Se vuelve a mirar el pago: puede haber cambiado desde que se buscó.
  let r;
  try {
    r = await verPago(auto.id, pedido.data.pagoId);
  } catch (e) {
    console.error("pedirDevolucion", e);
    return SIN_MOTOR;
  }
  if (!r.ok || !r.pago) return { ok: false, error: r.motivo ?? "No encontramos ese pago." };
  if (pedido.data.monto > r.pago.devolvible) {
    return { ok: false, error: `De este pago se puede devolver hasta ${pesos(r.pago.devolvible)}.` };
  }

  const admin = supabaseAdmin();
  const { data: abierto } = await admin
    .from("devoluciones")
    .select("id")
    .eq("empresa_id", ctx.empresaId)
    .eq("pago_id", r.pago.id)
    .in("estado", ["pendiente", "en_curso"])
    .limit(1);
  if (abierto?.length) return { ok: false, error: "Ya hay un pedido de devolución abierto para ese pago." };

  const { error } = await admin.from("devoluciones").insert({
    empresa_id: ctx.empresaId,
    automatizacion_id: auto.id,
    pago_id: r.pago.id,
    monto: pedido.data.monto,
    monto_pago: r.pago.monto,
    cliente: r.pago.cliente.slice(0, 200),
    motivo: pedido.data.motivo,
    pedida_por: ctx.email,
  });
  if (error) {
    console.error("pedirDevolucion (guardar)", error);
    return { ok: false, error: "No pudimos guardar el pedido. Probá de nuevo." };
  }
  await anotarActividad(
    ctx,
    "devolucion",
    `Pidió devolver ${pesos(pedido.data.monto)} a ${r.pago.cliente || "un cliente"} (operación ${r.pago.id}). Falta aprobarla.`,
  );
  return { ok: true };
}

export async function aprobarDevolucion(id: string): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "No encontramos ese pedido." };
  const auto = await automatizacionDe(ctx.empresaId);
  if (!auto) return SIN_AUTOMATIZACION;

  // Se toma el pedido de a uno: si dos personas aprueban a la vez, sigue una sola.
  const admin = supabaseAdmin();
  const ahora = new Date().toISOString();
  const colgada = new Date(Date.now() - COLGADA_MS).toISOString();
  const { data: pedido } = await admin
    .from("devoluciones")
    .update({ estado: "en_curso", resuelta_por: ctx.email, resuelta_el: ahora, resultado: null })
    .eq("id", id)
    .eq("empresa_id", ctx.empresaId)
    .or(`estado.in.(pendiente,error),and(estado.eq.en_curso,resuelta_el.lt.${colgada})`)
    .select("id, pago_id, monto, cliente, pedida_por")
    .maybeSingle();
  if (!pedido) return { ok: false, error: "Ese pedido ya no está para aprobar (puede que otra persona lo haya resuelto)." };

  const monto = Number(pedido.monto);
  const quien = pedido.cliente || "un cliente";
  let r;
  try {
    r = RespuestaDevolver.parse(
      await consultarMotor(auto.id, { accion: "devolver", pago: pedido.pago_id, monto, clave: pedido.id }, 60_000),
    );
  } catch (e) {
    // No sabemos si se hizo: queda «en curso» y se puede volver a aprobar (misma clave).
    console.error("aprobarDevolucion", e);
    await admin.from("devoluciones").update({ resultado: NO_CONFIRMADA }).eq("id", pedido.id);
    return { ok: false, error: NO_CONFIRMADA };
  }

  if (!r.ok || !r.devolucion) {
    const motivo = (r.motivo ?? "Mercado Pago no hizo la devolución.").slice(0, 480);
    await admin.from("devoluciones").update({ estado: "error", resultado: motivo }).eq("id", pedido.id);
    await anotarActividad(ctx, "devolucion", `Aprobó devolver ${pesos(monto)} a ${quien} (operación ${pedido.pago_id}), pero no se pudo: ${motivo}`);
    return { ok: false, error: motivo };
  }

  const hecho = `Mercado Pago devolvió ${pesos(r.devolucion.monto)} (devolución ${r.devolucion.id}).`;
  await admin
    .from("devoluciones")
    .update({ estado: "hecha", devolucion_id: r.devolucion.id.slice(0, 50), resultado: hecho })
    .eq("id", pedido.id);
  await anotarActividad(ctx, "devolucion", `Aprobó y devolvió ${pesos(r.devolucion.monto)} a ${quien} (operación ${pedido.pago_id}).`);
  await admin.from("ejecuciones").insert({
    automatizacion_id: auto.id,
    empresa_id: ctx.empresaId,
    resultado: "ok",
    detalle:
      `Devolvimos ${pesos(r.devolucion.monto)} a ${quien} (operación ${pedido.pago_id}). ` +
      `La pidió ${pedido.pedida_por ?? "alguien de tu empresa"} y la aprobó ${ctx.email}.`,
  });
  return { ok: true };
}

export async function rechazarDevolucion(id: string): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "No encontramos ese pedido." };
  const { data: pedido } = await supabaseAdmin()
    .from("devoluciones")
    .update({ estado: "rechazada", resuelta_por: ctx.email, resuelta_el: new Date().toISOString() })
    .eq("id", id)
    .eq("empresa_id", ctx.empresaId)
    .eq("estado", "pendiente")
    .select("pago_id, monto, cliente")
    .maybeSingle();
  if (!pedido) return { ok: false, error: "Ese pedido ya no está pendiente." };
  await anotarActividad(
    ctx,
    "devolucion",
    `Rechazó devolver ${pesos(Number(pedido.monto))} a ${pedido.cliente || "un cliente"} (operación ${pedido.pago_id}).`,
  );
  return { ok: true };
}
