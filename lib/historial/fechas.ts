/*
  Filtro por fecha del Historial (pedido del usuario, 2026-12-10).
  Las fechas llegan como AAAA-MM-DD (un <input type="date">) y se leen en hora de
  Argentina (-03:00, sin horario de verano): «desde» incluye ese día entero y
  «hasta» también. Pura, sin imports, para probarla con node --test.
*/

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** AAAA-MM-DD válida (que exista en el calendario), si no null. */
export function fechaValida(texto: string | null | undefined): string | null {
  if (!texto || !FECHA.test(texto)) return null;
  const d = new Date(`${texto}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto ? texto : null;
}

/**
 * Rango de instantes [desde, hasta) para consultar la base. Si falta uno de los
 * dos, queda abierto de ese lado; si vienen al revés, se dan vuelta.
 */
export function rangoDeFechas(desde: string | null, hasta: string | null): { desde: string | null; hasta: string | null } {
  let d = fechaValida(desde);
  let h = fechaValida(hasta);
  if (d && h && d > h) [d, h] = [h, d];
  const inicio = d ? new Date(`${d}T00:00:00-03:00`).toISOString() : null;
  let fin: string | null = null;
  if (h) {
    const siguiente = new Date(`${h}T00:00:00-03:00`);
    siguiente.setUTCDate(siguiente.getUTCDate() + 1);
    fin = siguiente.toISOString();
  }
  return { desde: inicio, hasta: fin };
}

/** ¿El instante (ISO) cae dentro del rango? */
export function dentroDelRango(fecha: string, rango: { desde: string | null; hasta: string | null }) {
  const t = Date.parse(fecha);
  return (!rango.desde || t >= Date.parse(rango.desde)) && (!rango.hasta || t < Date.parse(rango.hasta));
}
