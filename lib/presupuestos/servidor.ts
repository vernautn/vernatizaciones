import "server-only";
import { deAUna } from "@/lib/limites";
import { consultarMotor, usaMotor } from "@/lib/n8n/motor";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { firmaCorrecta, leerTokenPresupuesto, tokenPresupuesto, type TokenPresupuesto } from "./token";

/*
  La página pública de cada presupuesto (app/presupuesto, app/api/presupuestos).
  El presupuesto vive en la planilla de la empresa: se lo pide a n8n por el
  webhook de «Presupuestos» («ver» y «responder») y se espera la respuesta.
  Antes de mostrar o anotar nada, se comprueba la firma del link con el mail
  que tiene el presupuesto en la planilla.
*/

const SECRETO = process.env.N8N_CALLBACK_SECRET ?? "";
const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

export type EstadoPresupuesto = "pendiente" | "aceptado" | "rechazado" | "vencido" | "en-revision";

export interface ItemPresupuesto {
  cantidad: number;
  producto: string;
  precio: number | null;
  subtotal: number | null;
}

export interface PresupuestoPublico {
  numero: string;
  fecha: string;
  cliente: string;
  items: ItemPresupuesto[];
  total: number | null;
  vence: string;
  estado: EstadoPresupuesto;
  respondido: string;
  empresa: string;
}

/** El link que le llega al cliente (lo pide n8n en /api/n8n/presupuestos). */
export const linkPresupuesto = (automatizacionId: string, numero: string, mail: string) =>
  `${URL_APP}/presupuesto/${tokenPresupuesto(SECRETO, automatizacionId, numero, mail)}`;

/** Si la automatización del link existe, es de presupuestos, está activa y la ejecuta n8n. */
async function automatizacionActiva(id: string) {
  const { data } = await supabaseAdmin()
    .from("automatizaciones_activas")
    .select("id, tipo, estado")
    .eq("id", id)
    .maybeSingle();
  return Boolean(data && data.tipo === "presupuestos" && data.estado === "activa" && usaMotor(data.tipo));
}

const ESTADOS: EstadoPresupuesto[] = ["pendiente", "aceptado", "rechazado", "vencido", "en-revision"];
const textoCorto = (v: unknown, maximo: number) => (typeof v === "string" ? v.slice(0, maximo) : "");
const numeroONull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Lo que devolvió n8n, con la forma que esperamos (o null). */
function leerPresupuesto(r: unknown): (PresupuestoPublico & { mail: string }) | null {
  const p = (r as { ok?: boolean; presupuesto?: Record<string, unknown> })?.presupuesto;
  if ((r as { ok?: boolean })?.ok !== true || !p || typeof p !== "object") return null;
  const estado = ESTADOS.find((e) => e === p.estado);
  if (!estado || typeof p.mail !== "string" || typeof p.numero !== "string") return null;
  const items = (Array.isArray(p.items) ? p.items : []).slice(0, 100).map((i: Record<string, unknown>) => ({
    cantidad: numeroONull(i?.cantidad) ?? 1,
    producto: textoCorto(i?.producto, 200),
    precio: numeroONull(i?.precio),
    subtotal: numeroONull(i?.subtotal),
  }));
  return {
    numero: p.numero,
    mail: p.mail,
    fecha: textoCorto(p.fecha, 20),
    cliente: textoCorto(p.cliente, 120),
    items,
    total: numeroONull(p.total),
    vence: textoCorto(p.vence, 20),
    estado,
    respondido: textoCorto(p.respondido, 30),
    empresa: textoCorto(p.empresa, 120),
  };
}

/** Lo visto hace unos segundos (cada consulta lee la planilla): alivia a n8n y a Google. */
const CACHE_MS = 20_000;
const cache = new Map<string, { hasta: number; presupuesto: PresupuestoPublico }>();

export interface PresupuestoEncontrado {
  token: TokenPresupuesto;
  presupuesto: PresupuestoPublico;
}

/**
 * El presupuesto del link, o null si el link no es válido o ya no existe.
 * Tira ErrorMotor si n8n no contesta.
 */
export async function buscarPresupuesto(token: string, { sinCache = false } = {}): Promise<PresupuestoEncontrado | null> {
  const t = leerTokenPresupuesto(token);
  if (!t || !SECRETO) return null;
  const guardado = cache.get(token);
  if (!sinCache && guardado && guardado.hasta > Date.now()) return { token: t, presupuesto: guardado.presupuesto };
  if (!(await automatizacionActiva(t.id))) return null;

  const p = leerPresupuesto(await consultarMotor(t.id, { accion: "ver", numero: t.numero }));
  if (!p || p.numero !== t.numero || !firmaCorrecta(SECRETO, t, p.mail)) return null;
  // El mail solo sirve para comprobar la firma: no sale hacia la página.
  const presupuesto: PresupuestoPublico = {
    numero: p.numero,
    fecha: p.fecha,
    cliente: p.cliente,
    items: p.items,
    total: p.total,
    vence: p.vence,
    estado: p.estado,
    respondido: p.respondido,
    empresa: p.empresa,
  };
  cache.set(token, { hasta: Date.now() + CACHE_MS, presupuesto });
  if (cache.size > 2000) for (const [k, v] of cache) if (v.hasta < Date.now()) cache.delete(k);
  return { token: t, presupuesto };
}

export type ResultadoRespuesta = "aceptado" | "rechazado" | "ya-respondido" | "vencido" | "en-revision" | "no-disponible";

/**
 * Anota la respuesta del cliente. Las respuestas de una misma empresa van de
 * a una, y n8n vuelve a revisar que siga pendiente antes de anotar. Tira
 * ErrorMotor si n8n no contesta (la respuesta no quedó).
 */
export async function responderPresupuesto(
  token: string,
  respuesta: "aceptar" | "rechazar",
  comentario: string,
): Promise<ResultadoRespuesta> {
  const t = leerTokenPresupuesto(token);
  if (!t) return "no-disponible";
  return deAUna(`presupuestos:${t.id}`, async () => {
    const encontrado = await buscarPresupuesto(token, { sinCache: true });
    if (!encontrado) return "no-disponible";
    const { estado } = encontrado.presupuesto;
    if (estado === "aceptado" || estado === "rechazado") return "ya-respondido";
    if (estado !== "pendiente") return estado;

    const r = (await consultarMotor(t.id, { accion: "responder", numero: t.numero, respuesta, comentario })) as {
      ok?: boolean;
      estado?: string;
      motivo?: string;
    };
    cache.delete(token);
    if (r?.ok === true && (r.estado === "aceptado" || r.estado === "rechazado")) return r.estado;
    if (r?.motivo === "aceptado" || r?.motivo === "rechazado") return "ya-respondido";
    if (r?.motivo === "vencido" || r?.motivo === "en-revision") return r.motivo;
    if (r?.motivo === "no-existe") return "no-disponible";
    throw new Error("n8n no confirmó la respuesta del presupuesto");
  });
}
