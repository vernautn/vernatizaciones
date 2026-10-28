import "server-only";
import { consultarMotor, usaMotor } from "@/lib/n8n/motor";
import { supabaseAdmin } from "@/lib/supabase/admin";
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
}

export async function buscarPaginaReservas(token: string): Promise<PaginaReservas | null> {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  const { data } = await supabaseAdmin()
    .from("automatizaciones_activas")
    .select("id, tipo, estado, config, empresas(nombre)")
    .eq("token_formulario", token)
    .maybeSingle();
  if (!data || data.tipo !== "reserva-turnos" || data.estado !== "activa" || !usaMotor(data.tipo)) return null;
  return {
    id: data.id,
    empresa: data.empresas?.nombre ?? "",
    config: configDeReservas((data.config ?? {}) as ConfigAutomatizacion),
  };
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

/*
  Las reservas de una misma empresa van de a una: así la segunda que pide el
  mismo horario ya ve la primera en la planilla (n8n revisa antes de anotar).
*/
const filas = new Map<string, Promise<unknown>>();

function deAUna<T>(clave: string, tarea: () => Promise<T>): Promise<T> {
  const anterior = filas.get(clave) ?? Promise.resolve();
  const esta = anterior.catch(() => {}).then(tarea);
  filas.set(clave, esta);
  void esta.finally(() => {
    if (filas.get(clave) === esta) filas.delete(clave);
  });
  return esta;
}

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
    const r = (await consultarMotor(pagina.id, { accion: "reservar", desde, hasta, turno })) as {
      ok?: boolean;
      motivo?: string;
    };
    cache.delete(pagina.id);
    if (r?.ok === true) return "reservado";
    if (r?.motivo === "ocupado") return "ocupado";
    throw new Error("n8n no confirmó la reserva");
  });
}

/*
  Límites por IP (y por mail) para que nadie llene la agenda de una empresa ni
  use la página para mandar mails a cualquiera. Ventana deslizante en memoria.
*/
const pedidos = new Map<string, { ventanaMs: number; veces: number[] }>();

export function dentroDelLimite(clave: string, maximo: number, ventanaMs: number) {
  const ahora = Date.now();
  const veces = (pedidos.get(clave)?.veces ?? []).filter((t) => ahora - t < ventanaMs);
  const permitido = veces.length < maximo;
  if (permitido) veces.push(ahora);
  pedidos.set(clave, { ventanaMs, veces });
  if (pedidos.size > 10_000) {
    for (const [k, p] of pedidos) if (p.veces.every((t) => ahora - t >= p.ventanaMs)) pedidos.delete(k);
  }
  return permitido;
}
