import { createHmac, timingSafeEqual } from "node:crypto";

/*
  El link de cada turno (/turno/<token>): el que le llega al cliente en la
  confirmación de «Reserva de turnos» y en el recordatorio, para confirmar que
  va, cambiar el día o la hora, o cancelar. El token es «<id de la Reserva de
  turnos>.<AAAAMMDDHHMM>.<firma>»: la firma (HMAC con el secreto de la web)
  incluye el mail del cliente, así que nadie puede armar el link de otro turno;
  si el turno cambia de día u hora, el link viejo deja de andar (el nuevo llega
  en la confirmación del cambio). No va ningún dato personal en el link.
  Sin dependencias: lo prueba lib/turnos/token.test.ts.
*/

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MOMENTO = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/;
const FIRMA = /^[A-Za-z0-9_-]{22}$/;

export interface TokenTurno {
  /** La «Reserva de turnos» de la empresa. */
  id: string;
  /** AAAA-MM-DD */
  fecha: string;
  /** HH:MM */
  hora: string;
  firma: string;
}

const compacto = (fecha: string, hora: string) => `${fecha.replace(/-/g, "")}${hora.replace(":", "")}`;

export function firmaTurno(secreto: string, id: string, fecha: string, hora: string, mail: string) {
  return createHmac("sha256", secreto)
    .update(`turno|${id.toLowerCase()}|${fecha}|${hora}|${mail.trim().toLowerCase()}`)
    .digest("base64url")
    .slice(0, 22);
}

export function tokenTurno(secreto: string, id: string, fecha: string, hora: string, mail: string) {
  return `${id.toLowerCase()}.${compacto(fecha, hora)}.${firmaTurno(secreto, id, fecha, hora, mail)}`;
}

/** Las partes del token, o null si no tiene la forma de uno nuestro. */
export function leerTokenTurno(token: string): TokenTurno | null {
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  const [id, momento, firma] = partes;
  const m = momento.match(MOMENTO);
  if (!ID.test(id) || !m || !FIRMA.test(firma)) return null;
  const [, a, mes, d, h, min] = m;
  if (Number(mes) < 1 || Number(mes) > 12 || Number(d) < 1 || Number(d) > 31 || Number(h) > 23 || Number(min) > 59) return null;
  return { id: id.toLowerCase(), fecha: `${a}-${mes}-${d}`, hora: `${h}:${min}`, firma };
}

/** Si la firma del token corresponde a ese turno y ese mail. */
export function firmaDeTurnoCorrecta(secreto: string, token: TokenTurno, mail: string) {
  if (!secreto || !mail) return false;
  const esperada = Buffer.from(firmaTurno(secreto, token.id, token.fecha, token.hora, mail));
  const recibida = Buffer.from(token.firma);
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}
