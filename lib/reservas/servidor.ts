import "server-only";
import { deAUna, dentroDelLimite } from "@/lib/limites";
import { consultarMotor, usaMotor } from "@/lib/n8n/motor";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { linkTurno } from "@/lib/turnos/links";
import type { ConfigAutomatizacion } from "@/lib/datos/tipos";
import {
  configDeReservas,
  enArgentinaMs,
  esTurnoValido,
  horariosLibres,
  rangoDeConsulta,
  type ConfigReservas,
  type DiaLibre,
  type Ocupado,
} from "./horarios";

/*
  La página de reservas pública de cada empresa (app/reservar, app/api/reservas).
  El token del link identifica a su «Reserva de turnos». Lo ocupado lo sabe
  n8n (planilla de turnos y Google Calendar): se le pregunta por el webhook y
  se espera su respuesta. Lo que se guarda en memoria (los horarios por unos
  segundos, la fila de reservas y los límites) alcanza con un solo servidor.
*/

export interface PaginaReservas {
  id: string;
  empresa: string;
  config: ConfigReservas;
  /** El de la página de reservas (/reservar/<token>). */
  tokenFormulario: string;
}

async function pagina(columna: "token_formulario" | "id", valor: string): Promise<PaginaReservas | null> {
  const { data } = await supabaseAdmin()
    .from("automatizaciones_activas")
    .select("id, tipo, estado, config, token_formulario, empresas(nombre)")
    .eq(columna, valor)
    .maybeSingle();
  if (!data || data.tipo !== "reserva-turnos" || data.estado !== "activa" || !usaMotor(data.tipo)) return null;
  return {
    id: data.id,
    empresa: data.empresas?.nombre ?? "",
    config: configDeReservas((data.config ?? {}) as ConfigAutomatizacion),
    tokenFormulario: data.token_formulario ?? "",
  };
}

export async function buscarPaginaReservas(token: string): Promise<PaginaReservas | null> {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  return pagina("token_formulario", token);
}

/** La «Reserva de turnos» del link de un turno (lib/turnos/token.ts). */
export async function paginaReservasPorId(id: string): Promise<PaginaReservas | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return null;
  return pagina("id", id);
}

const ocupadosValidos = (r: unknown): Ocupado[] | null => {
  const ocupados = (r as { ok?: boolean; ocupados?: unknown })?.ocupados;
  if ((r as { ok?: boolean })?.ok !== true || !Array.isArray(ocupados)) return null;
  return ocupados.filter(
    (o): o is Ocupado => Number.isFinite((o as Ocupado)?.inicio) && Number.isFinite((o as Ocupado)?.fin),
  );
};

/** Cada consulta lee la planilla y el calendario: unos segundos de memoria alivian a n8n y a Google. */
const CACHE_MS = 20_000;
const cache = new Map<string, { hasta: number; ocupados: Ocupado[] }>();

/** Después de un cambio en la agenda (reserva, cambio o cancelación), los horarios se vuelven a pedir. */
export const olvidarHorarios = (id: string) => cache.delete(id);

/** Los días con sus turnos libres. Tira ErrorMotor si n8n no contesta o contesta mal. */
export async function horariosDe(pagina: PaginaReservas): Promise<DiaLibre[]> {
  const ahora = Date.now();
  let guardado = cache.get(pagina.id);
  if (!guardado || guardado.hasta < ahora) {
    const ocupados = ocupadosValidos(
      await consultarMotor(pagina.id, { accion: "horarios", ...rangoDeConsulta(pagina.config, ahora) }),
    );
    if (!ocupados) throw new Error("n8n no devolvió los horarios ocupados");
    guardado = { hasta: ahora + CACHE_MS, ocupados };
    cache.set(pagina.id, guardado);
  }
  return horariosLibres(pagina.config, guardado.ocupados, ahora);
}

export interface DatosTurno {
  fecha: string;
  hora: string;
  servicio: string;
  nombre: string;
  mail: string;
  telefono: string;
  comentario: string;
}

export type ResultadoReserva = "reservado" | "ocupado" | "fuera-de-horario" | "servicio-invalido";

// Las reservas de una misma empresa van de a una (deAUna): así la segunda que pide el
// mismo horario ya ve la primera en la planilla (n8n revisa antes de anotar).

/** Reserva el turno. Tira ErrorMotor si n8n no contesta (el turno no quedó). */
export async function reservarTurno(pagina: PaginaReservas, turno: DatosTurno): Promise<ResultadoReserva> {
  const { config } = pagina;
  if (!esTurnoValido(config, turno.fecha, turno.hora, Date.now())) return "fuera-de-horario";
  if (config.servicios.length > 0 ? !config.servicios.includes(turno.servicio) : turno.servicio !== "") {
    return "servicio-invalido";
  }

  return deAUna(pagina.id, async () => {
    // Lo ocupado de ese día (n8n vuelve a leer la planilla y el calendario).
    const desde = new Date(enArgentinaMs(turno.fecha, "00:00")).toISOString();
    const hasta = new Date(enArgentinaMs(turno.fecha, "00:00") + 24 * 3_600_000).toISOString();
    // El link del turno va en la confirmación: con él, el cliente lo confirma, lo cambia o lo cancela.
    const link = linkTurno(pagina.id, turno.fecha, turno.hora, turno.mail);
    const r = (await consultarMotor(pagina.id, { accion: "reservar", desde, hasta, turno, link })) as {
      ok?: boolean;
      motivo?: string;
    };
    cache.delete(pagina.id);
    if (r?.ok === true) return "reservado";
    if (r?.motivo === "ocupado") return "ocupado";
    throw new Error("n8n no confirmó la reserva");
  });
}

export interface DatosEspera {
  fecha: string;
  servicio: string;
  nombre: string;
  mail: string;
  telefono: string;
}

/** Rango de un día (de 0 a 24 h de Argentina), como lo pide n8n. */
export const rangoDelDia = (fecha: string) => ({
  desde: new Date(enArgentinaMs(fecha, "00:00")).toISOString(),
  hasta: new Date(enArgentinaMs(fecha, "00:00") + 24 * 3_600_000).toISOString(),
});

/**
 * Anota a alguien en la lista de espera de un día (una fila de la planilla de
 * turnos con «Lista de espera»). Si se cancela un turno de ese día desde el
 * link del mail, n8n le avisa. Tira ErrorMotor si n8n no contesta.
 */
export async function anotarEnEspera(pagina: PaginaReservas, datos: DatosEspera): Promise<"anotado" | "fecha-invalida" | "servicio-invalido"> {
  const { config } = pagina;
  const ahora = Date.now();
  // Un día que se atiende, de hoy a «días para adelante».
  const dias = horariosLibres(config, [], ahora).map((d) => d.fecha);
  if (!dias.includes(datos.fecha)) return "fecha-invalida";
  if (config.servicios.length > 0 ? !config.servicios.includes(datos.servicio) : datos.servicio !== "") return "servicio-invalido";
  const r = (await consultarMotor(pagina.id, { accion: "espera", ...rangoDelDia(datos.fecha), espera: datos })) as { ok?: boolean };
  if (r?.ok !== true) throw new Error("n8n no confirmó la lista de espera");
  return "anotado";
}

// Límites por IP (y por mail) para que nadie llene la agenda de una empresa ni
// use la página para mandar mails a cualquiera: lib/limites.ts.
export { dentroDelLimite };
