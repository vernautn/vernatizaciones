import type { ConfigAutomatizacion } from "@/lib/datos/tipos";

/*
  Los horarios libres de la página de reservas («Reserva de turnos»). n8n
  devuelve lo ocupado (los turnos de la planilla y los eventos del Google
  Calendar de la empresa); acá se arma la grilla con el horario de atención
  de la configuración y se saca lo ocupado. Todo en hora de Argentina (UTC−3
  todo el año).
*/

const ZONA = "America/Argentina/Buenos_Aires";
const UNA_HORA = 3_600_000;

/** Días de la semana de cada opción de «Días que atendés» (0 = domingo). */
const DIAS_POR_OPCION: Record<string, number[]> = {
  lv: [1, 2, 3, 4, 5],
  ls: [1, 2, 3, 4, 5, 6],
  ms: [2, 3, 4, 5, 6],
  todos: [0, 1, 2, 3, 4, 5, 6],
};

export interface ConfigReservas {
  dias: number[];
  /** Minutos desde la medianoche. */
  desde: number;
  hasta: number;
  /** Minutos. */
  duracion: number;
  /** Horas. */
  anticipacion: number;
  diasAdelante: number;
  servicios: string[];
}

export interface Ocupado {
  inicio: number;
  fin: number;
}

export interface DiaLibre {
  /** AAAA-MM-DD */
  fecha: string;
  /** HH:MM de cada turno libre, en orden. */
  horas: string[];
}

const minutos = (hora: string) => {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + (m || 0);
};
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const entero = (v: unknown, porDefecto: number) => (Number.isFinite(Number(v)) && String(v) !== "" ? Number(v) : porDefecto);

export function configDeReservas(config: ConfigAutomatizacion): ConfigReservas {
  return {
    dias: DIAS_POR_OPCION[String(config.dias)] ?? DIAS_POR_OPCION.lv,
    desde: minutos(String(config.desde || "09:00")),
    hasta: minutos(String(config.hasta || "18:00")),
    duracion: Math.max(10, entero(config.duracion, 30)),
    anticipacion: Math.max(0, entero(config.anticipacion, 2)),
    diasAdelante: Math.max(1, entero(config.diasAdelante, 30)),
    servicios: String(config.servicios ?? "")
      .split("\n")
      .map((s) => s.trim().replace(/\s+/g, " "))
      .filter(Boolean)
      .slice(0, 30),
  };
}

/** AAAA-MM-DD en Argentina, dentro de n días. */
export function fechaArgentina(ms: number, dias = 0) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date(ms + dias * 24 * UNA_HORA));
}

export const enArgentinaMs = (fecha: string, hora: string) => Date.parse(`${fecha}T${hora}:00-03:00`);
const diaDeLaSemana = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay();

/** Lo que hay que preguntarle a n8n: desde ahora hasta el final del último día que se puede reservar. */
export function rangoDeConsulta(c: ConfigReservas, ahora: number) {
  return {
    desde: new Date(ahora).toISOString(),
    hasta: new Date(enArgentinaMs(fechaArgentina(ahora, c.diasAdelante + 1), "00:00")).toISOString(),
  };
}

/** Los turnos que ofrece la configuración un día (sin mirar lo ocupado), en minutos. */
function turnosDelDia(c: ConfigReservas) {
  const turnos: number[] = [];
  for (let m = c.desde; m + c.duracion <= c.hasta; m += c.duracion) turnos.push(m);
  return turnos;
}

/**
 * Si el turno es uno de los que ofrece la configuración: un día que se
 * atiende, dentro del horario, con la anticipación pedida y no más allá de
 * los días para adelante. No mira si está ocupado (eso lo revisa n8n).
 */
export function esTurnoValido(c: ConfigReservas, fecha: string, hora: string, ahora: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) return false;
  const inicio = enArgentinaMs(fecha, hora);
  if (!Number.isFinite(inicio) || fecha > fechaArgentina(ahora, c.diasAdelante)) return false;
  if (!c.dias.includes(diaDeLaSemana(fecha))) return false;
  if (!turnosDelDia(c).includes(minutos(hora))) return false;
  return inicio >= ahora + c.anticipacion * UNA_HORA;
}

/** Cada día que se atiende, de hoy a «días para adelante», con sus turnos libres. */
export function horariosLibres(c: ConfigReservas, ocupados: Ocupado[], ahora: number): DiaLibre[] {
  const dias: DiaLibre[] = [];
  for (let n = 0; n <= c.diasAdelante; n++) {
    const fecha = fechaArgentina(ahora, n);
    if (!c.dias.includes(diaDeLaSemana(fecha))) continue;
    const horas = turnosDelDia(c)
      .map(hhmm)
      .filter((hora) => {
        const inicio = enArgentinaMs(fecha, hora);
        const fin = inicio + c.duracion * 60_000;
        return inicio >= ahora + c.anticipacion * UNA_HORA && !ocupados.some((o) => o.inicio < fin && inicio < o.fin);
      });
    dias.push({ fecha, horas });
  }
  return dias;
}
