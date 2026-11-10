import "server-only";
import { separarEmails } from "@/lib/catalogo/validacion";
import { deAUna } from "@/lib/limites";
import { consultarMotor, usaMotor } from "@/lib/n8n/motor";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { leerTokenPagos, quienEs, rolDe, tokenPagos, type RolPagos, type TokenPagos } from "./token";

/*
  La página de «Pagos a proveedores» (app/pagos, app/api/pagos): quienes
  aprueban ven las facturas que esperan su aprobación y quienes pagan, las que
  ya se pueden pagar, para anotar el pago. Las facturas viven en la planilla de
  gastos de la empresa: se las pide a n8n por el webhook de la automatización
  («ver», «aprobar», «rechazar» y «pagar») y se espera la respuesta. Antes de
  mostrar o anotar nada, se comprueba que el link sea de una persona que hoy
  está en la configuración con ese rol. n8n vuelve a revisar el estado de la
  factura antes de anotar.
*/

const SECRETO = process.env.N8N_CALLBACK_SECRET ?? "";
const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");
/** Días que sirve cada link (cada mail trae uno nuevo). */
const DIAS_LINK = 14;

export type EstadoPago = "por-aprobar" | "por-pagar" | "pagada" | "rechazada";

export interface FacturaPago {
  clave: string;
  proveedor: string;
  comprobante: string;
  fecha: string;
  vencimiento: string;
  monto: number;
  pdf: string;
  estado: EstadoPago;
  /** «Aprobada por …» o «Rechazada por …», tal como quedó en la planilla. */
  aprobacion: string;
  pagadaEl: string;
  medio: string;
  operacion: string;
  /** Si parece la misma factura que otra fila (para no pagarla dos veces): el número de esa fila. */
  repetidaDe: number;
}

export interface PaginaPagos {
  mail: string;
  rol: RolPagos;
  empresa: string;
  montoAprobacion: number;
  facturas: FacturaPago[];
}

const hoyEnArgentina = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const sumarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** El link para un mail de la configuración (lo pide n8n en /api/n8n/pagos-proveedores). */
export const linkPagos = (automatizacionId: string, rol: RolPagos, mail: string) =>
  `${URL_APP}/pagos/${tokenPagos(SECRETO, automatizacionId, rol, sumarDias(hoyEnArgentina(), DIAS_LINK), mail)}`;

/** Las listas de la configuración: quienes aprueban y quienes pagan. */
export const personasDe = (config: Record<string, unknown> | null) => ({
  aprobadores: separarEmails(String(config?.aprobadores ?? "")),
  pagadores: separarEmails(String(config?.destinatarios ?? "")),
});

/** La automatización del link, si existe, es de pagos, está activa y la ejecuta n8n. */
async function automatizacionDe(id: string) {
  const { data } = await supabaseAdmin()
    .from("automatizaciones_activas")
    .select("id, tipo, estado, config")
    .eq("id", id)
    .maybeSingle();
  if (!data || data.tipo !== "pagos-proveedores" || data.estado !== "activa" || !usaMotor(data.tipo)) return null;
  return data;
}

/** Quién abrió el link (o null si no sirve: mal armado, vencido o de alguien que ya no está). */
async function duenioDelLink(token: string): Promise<{ t: TokenPagos; mail: string } | null> {
  const t = leerTokenPagos(token);
  if (!t || !SECRETO || t.vence < hoyEnArgentina()) return null;
  const auto = await automatizacionDe(t.id);
  if (!auto) return null;
  const { aprobadores, pagadores } = personasDe(auto.config as Record<string, unknown>);
  const mail = quienEs(SECRETO, t, aprobadores, pagadores);
  return mail ? { t, mail } : null;
}

const ESTADOS: EstadoPago[] = ["por-aprobar", "por-pagar", "pagada", "rechazada"];
const textoCorto = (v: unknown, maximo: number) => (typeof v === "string" ? v.slice(0, maximo) : "");

/** Lo que devolvió n8n, con la forma que esperamos. */
function leerFacturas(r: unknown): { empresa: string; montoAprobacion: number; facturas: FacturaPago[] } | null {
  const x = r as { ok?: boolean; empresa?: unknown; montoAprobacion?: unknown; facturas?: unknown };
  if (x?.ok !== true || !Array.isArray(x.facturas)) return null;
  const facturas = x.facturas.slice(0, 300).flatMap((f: Record<string, unknown>) => {
    const estado = ESTADOS.find((e) => e === f?.estado);
    if (!estado || typeof f.clave !== "string" || !/^\d{1,6}-[0-9a-f]{8}$/.test(f.clave) || typeof f.monto !== "number") return [];
    return [
      {
        clave: f.clave,
        proveedor: textoCorto(f.proveedor, 200),
        comprobante: textoCorto(f.comprobante, 100),
        fecha: textoCorto(f.fecha, 10),
        vencimiento: textoCorto(f.vencimiento, 10),
        monto: f.monto,
        pdf: typeof f.pdf === "string" && /^https:\/\//.test(f.pdf) ? f.pdf.slice(0, 500) : "",
        estado,
        aprobacion: textoCorto(f.aprobacion, 300),
        pagadaEl: textoCorto(f.pagadaEl, 10),
        medio: textoCorto(f.medio, 60),
        operacion: textoCorto(f.operacion, 60),
        repetidaDe: typeof f.repetidaDe === "number" && f.repetidaDe > 0 ? f.repetidaDe : 0,
      },
    ];
  });
  return {
    empresa: textoCorto(x.empresa, 120),
    montoAprobacion: typeof x.montoAprobacion === "number" ? x.montoAprobacion : 0,
    facturas,
  };
}

/** Lo que ve cada rol: quien aprueba, lo que espera aprobación (y lo que ya decidió); quien paga, lo que se puede pagar (y lo pagado). */
const loQueVe = (rol: RolPagos, f: FacturaPago) =>
  rol === "ap" || (rol === "a" ? f.estado === "por-aprobar" || f.estado === "rechazada" || Boolean(f.aprobacion) : f.estado !== "por-aprobar" && f.estado !== "rechazada");

/**
 * Las facturas del link, o null si el link no sirve. Tira ErrorMotor si n8n
 * no contesta.
 */
export async function verPagos(token: string): Promise<PaginaPagos | null> {
  const duenio = await duenioDelLink(token);
  if (!duenio) return null;
  const leido = leerFacturas(await consultarMotor(duenio.t.id, { accion: "ver" }));
  if (!leido) throw new Error("n8n no devolvió las facturas");
  return {
    mail: duenio.mail,
    rol: duenio.t.rol,
    empresa: leido.empresa,
    montoAprobacion: leido.montoAprobacion,
    facturas: leido.facturas.filter((f) => loQueVe(duenio.t.rol, f)),
  };
}

export type PedidoPago =
  | { accion: "aprobar"; clave: string }
  | { accion: "rechazar"; clave: string; motivo: string }
  | { accion: "pagar"; clave: string; fecha: string; medio: string; operacion: string };

export type ResultadoPago =
  | "aprobada"
  | "rechazada"
  | "pagada"
  | "ya-aprobada"
  | "ya-rechazada"
  | "ya-pagada"
  | "sin-aprobar"
  | "no-corresponde"
  | "no-existe"
  | "no-disponible";

const RESULTADOS: ResultadoPago[] = ["aprobada", "rechazada", "pagada", "ya-aprobada", "ya-rechazada", "ya-pagada", "sin-aprobar", "no-corresponde", "no-existe"];

/**
 * Anota lo que decidió la persona del link. Aprobar y rechazar solo quien
 * aprueba; pagar solo quien paga. Los pedidos de una misma empresa van de a
 * uno, y n8n vuelve a revisar el estado de la factura antes de anotar. Tira
 * ErrorMotor si n8n no contesta (no quedó nada anotado).
 */
export async function decidirPago(token: string, pedido: PedidoPago): Promise<ResultadoPago> {
  const t = leerTokenPagos(token);
  if (!t) return "no-disponible";
  return deAUna(`pagos-proveedores:${t.id}`, async () => {
    const duenio = await duenioDelLink(token);
    if (!duenio) return "no-disponible";
    const puedeAprobar = duenio.t.rol !== "p";
    const puedePagar = duenio.t.rol !== "a";
    if ((pedido.accion === "pagar" && !puedePagar) || (pedido.accion !== "pagar" && !puedeAprobar)) return "no-corresponde";
    const r = (await consultarMotor(duenio.t.id, { ...pedido, quien: duenio.mail })) as { ok?: boolean; estado?: string; motivo?: string };
    const resultado = RESULTADOS.find((x) => x === (r?.ok === true ? r.estado : r?.motivo));
    if (!resultado) throw new Error("n8n no confirmó el pedido de pago");
    return resultado;
  });
}

/** Si el mail está en la configuración con ese rol (para /api/n8n/pagos-proveedores). */
export function rolValido(config: Record<string, unknown> | null, mail: string, rol: RolPagos) {
  const { aprobadores, pagadores } = personasDe(config);
  return rolDe(mail, aprobadores, pagadores) === rol;
}
