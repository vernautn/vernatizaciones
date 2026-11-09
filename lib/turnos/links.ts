import "server-only";
import { tokenTurno } from "./token";

/*
  Los links que le llegan al cliente por mail: el de su turno (confirmar,
  cambiar o cancelar, app/turno) y el de la página de reservas de la empresa
  (app/reservar). Los firma la web con su secreto (lib/turnos/token.ts).
*/

const SECRETO = process.env.N8N_CALLBACK_SECRET ?? "";
const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

/** El link del turno: id de la «Reserva de turnos», día y hora, firmado con el mail del cliente. */
export const linkTurno = (reservaId: string, fecha: string, hora: string, mail: string) =>
  `${URL_APP}/turno/${tokenTurno(SECRETO, reservaId, fecha, hora, mail)}`;

/** La página de reservas de la empresa (el token es el de su «Reserva de turnos»). */
export const linkReservas = (tokenFormulario: string) => `${URL_APP}/reservar/${tokenFormulario}`;

export const SECRETO_TURNOS = SECRETO;
