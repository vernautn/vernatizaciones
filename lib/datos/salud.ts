/*
  La salud de una automatización activa, para el monitor de Inicio y las
  tarjetas de Activas. Función pura (sin imports a propósito: se prueba con
  lib/datos/salud.test.ts). El texto lo arma la pantalla.
*/

export type FrecuenciaSalud = "minutos" | "hora" | "dia" | "semana" | "mes";

export interface DatosSalud {
  estado: "activa" | "pausada" | "error";
  /** Si cada cuánto corre sola (sin valor: corre cuando llega algo). */
  frecuencia?: FrecuenciaSalud;
  creadaEl: string;
  /** Lo que se sabe de n8n (lo actualiza el mantenimiento). */
  ultimaVueltaEl: string | null;
  ultimaVueltaOk: boolean | null;
  /** Lo último que anotó en el Historial. */
  ultimaEjecucionEl: string | null;
  reintentoEl: string | null;
  /** El último registro del Historial de esta automatización. */
  ultimoRegistro?: { fecha: string; resultado: "ok" | "error"; detalle: string };
  /** Contactos o mensajes que esperan que el motor vuelva a responder. */
  pendientes: number;
  /** Cuenta que falta conectar (o que se desconectó), si hay. */
  faltaCuenta?: string;
}

export type Salud =
  | { nivel: "pausada" }
  | { nivel: "problema"; motivo: "cuenta"; cuenta: string }
  | { nivel: "problema"; motivo: "error"; detalle: string; fecha: string }
  | { nivel: "atencion"; motivo: "pendientes"; cantidad: number }
  | { nivel: "atencion"; motivo: "reintento"; cuando: string; detalle?: string }
  | { nivel: "atencion"; motivo: "atrasada"; ultima: string | null }
  | { nivel: "atencion"; motivo: "cortada"; fecha: string }
  | { nivel: "bien"; ultima: string | null };

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;

/** Cuánto puede pasar sin que corra antes de avisar que está atrasada. */
export const TOLERANCIA: Record<FrecuenciaSalud, number> = {
  minutos: 45 * MINUTO,
  hora: 3 * HORA,
  dia: 26 * HORA,
  semana: 8 * DIA,
  mes: 32 * DIA,
};

/** Un error del Historial deja de mostrarse en el monitor después de una semana. */
const VIGENCIA_DEL_ERROR = 7 * DIA;

const ms = (fecha: string | null | undefined) => (fecha ? Date.parse(fecha) : Number.NaN);

/** La fecha más nueva de las que hay (o null). */
function laMasNueva(...fechas: (string | null | undefined)[]) {
  let mejor: string | null = null;
  for (const f of fechas) if (f && (mejor === null || ms(f) > ms(mejor))) mejor = f;
  return mejor;
}

export function saludDe(d: DatosSalud, ahora: number): Salud {
  if (d.estado === "pausada") return { nivel: "pausada" };
  if (d.faltaCuenta) return { nivel: "problema", motivo: "cuenta", cuenta: d.faltaCuenta };
  if (d.pendientes > 0) return { nivel: "atencion", motivo: "pendientes", cantidad: d.pendientes };

  const registro = d.ultimoRegistro;
  const errorVigente =
    registro?.resultado === "error" && ahora - ms(registro.fecha) < VIGENCIA_DEL_ERROR ? registro : undefined;

  if (d.reintentoEl) {
    return { nivel: "atencion", motivo: "reintento", cuando: d.reintentoEl, detalle: errorVigente?.detalle };
  }
  if (errorVigente) return { nivel: "problema", motivo: "error", detalle: errorVigente.detalle, fecha: errorVigente.fecha };

  const ultima = laMasNueva(d.ultimaVueltaEl, d.ultimaEjecucionEl);
  if (d.frecuencia) {
    // Si nunca corrió, se cuenta desde que se activó.
    const desde = ultima ?? d.creadaEl;
    if (ahora - ms(desde) > TOLERANCIA[d.frecuencia]) return { nivel: "atencion", motivo: "atrasada", ultima };
  }
  // La última vuelta se cortó sin anotar nada (por ejemplo, la web no respondía).
  const vuelta = ms(d.ultimaVueltaEl);
  if (
    d.ultimaVueltaOk === false &&
    d.ultimaVueltaEl &&
    !(ms(d.ultimaEjecucionEl) > vuelta) &&
    ahora - vuelta < VIGENCIA_DEL_ERROR
  ) {
    return { nivel: "atencion", motivo: "cortada", fecha: d.ultimaVueltaEl };
  }
  return { nivel: "bien", ultima };
}

/** Si la salud pide que la empresa mire algo. */
export const pideAtencion = (s: Salud) => s.nivel === "problema" || s.nivel === "atencion";
