import "server-only";
import { deAUna } from "@/lib/limites";
import { consultarMotor } from "@/lib/n8n/motor";
import { enArgentinaMs, esTurnoValido } from "@/lib/reservas/horarios";
import { olvidarHorarios, paginaReservasPorId, rangoDelDia, type PaginaReservas } from "@/lib/reservas/servidor";
import { linkReservas, linkTurno, SECRETO_TURNOS } from "./links";
import { firmaDeTurnoCorrecta, leerTokenTurno, type TokenTurno } from "./token";

/*
  La página del link de cada turno (app/turno, app/api/turnos): el cliente
  confirma que va, lo cambia de día u hora o lo cancela. El turno vive en la
  planilla de la empresa: se le pregunta a n8n («Reserva de turnos», acción
  «ver») y, antes de mostrar o cambiar nada, se comprueba la firma del link
  con el mail que tiene el turno en la planilla. Los cambios van de a uno por
  empresa, como las reservas (deAUna), y n8n vuelve a revisar todo antes de
  anotar.
*/

export interface TurnoPublico {
  fecha: string;
  hora: string;
  cliente: string;
  servicio: string;
  cancelado: boolean;
  confirmado: boolean;
  /** El turno ya empezó o pasó: no se puede cambiar. */
  pasado: boolean;
  empresa: string;
}

export interface TurnoEncontrado {
  pagina: PaginaReservas;
  datos: TokenTurno;
  mail: string;
  turno: TurnoPublico;
}

const texto = (v: unknown, maximo: number) => (typeof v === "string" ? v.slice(0, maximo) : "");

/** El turno del link, si la firma corresponde (null si no existe o el link no es válido). Tira si n8n no contesta. */
export async function buscarTurno(token: string): Promise<TurnoEncontrado | null> {
  const datos = leerTokenTurno(token);
  if (!datos) return null;
  const pagina = await paginaReservasPorId(datos.id);
  if (!pagina) return null;
  const r = (await consultarMotor(pagina.id, { accion: "ver", fecha: datos.fecha, hora: datos.hora, ...rangoDelDia(datos.fecha) })) as {
    ok?: boolean;
    turnos?: unknown;
  };
  if (r?.ok !== true || !Array.isArray(r.turnos)) throw new Error("n8n no devolvió el turno");
  // El de este mail (si hay uno cancelado y otro vigente con el mismo mail, el vigente).
  const candidatos = (r.turnos as Record<string, unknown>[])
    .filter((t) => typeof t?.mail === "string" && firmaDeTurnoCorrecta(SECRETO_TURNOS, datos, t.mail as string))
    .sort((a, b) => Number(Boolean(a.cancelado)) - Number(Boolean(b.cancelado)));
  const t = candidatos[0];
  if (!t) return null;
  return {
    pagina,
    datos,
    mail: t.mail as string,
    turno: {
      fecha: datos.fecha,
      hora: datos.hora,
      cliente: texto(t.cliente, 120),
      servicio: texto(t.servicio, 120),
      cancelado: t.cancelado === true,
      confirmado: t.confirmado === true,
      pasado: enArgentinaMs(datos.fecha, datos.hora) <= Date.now(),
      empresa: pagina.empresa,
    },
  };
}

export type ResultadoTurno =
  | "confirmado"
  | "cancelado"
  | "cambiado"
  | "ocupado"
  | "fuera-de-horario"
  | "no-existe"
  | "ya-cancelado"
  | "paso";

/**
 * Confirma, cancela o cambia el turno del link. Con «cambiado», devuelve el
 * link nuevo (el viejo deja de andar: era de otro día u hora). Tira si n8n no
 * contesta (no cambió nada, o n8n no llegó a confirmarlo).
 */
export async function cambiarTurno(
  token: string,
  accion: "confirmar" | "cancelar" | "cambiar",
  nueva?: { fecha: string; hora: string },
): Promise<{ resultado: ResultadoTurno; link?: string }> {
  const encontrado = await buscarTurno(token);
  if (!encontrado) return { resultado: "no-existe" };
  const { pagina, datos, mail, turno } = encontrado;
  if (turno.cancelado) return { resultado: "ya-cancelado" };
  if (turno.pasado) return { resultado: "paso" };
  if (accion === "cambiar") {
    if (!nueva || !esTurnoValido(pagina.config, nueva.fecha, nueva.hora, Date.now())) return { resultado: "fuera-de-horario" };
    if (nueva.fecha === datos.fecha && nueva.hora === datos.hora) return { resultado: "cambiado", link: linkTurno(pagina.id, datos.fecha, datos.hora, mail) };
  }

  // Lo que tiene que leer n8n de tu calendario: el día del turno y, si se cambia, también el nuevo.
  const dias = [datos.fecha, ...(accion === "cambiar" && nueva ? [nueva.fecha] : [])].sort();
  const rango = { desde: rangoDelDia(dias[0]).desde, hasta: rangoDelDia(dias[dias.length - 1]).hasta };
  const link = accion === "cambiar" && nueva ? linkTurno(pagina.id, nueva.fecha, nueva.hora, mail) : undefined;

  return deAUna(pagina.id, async () => {
    const r = (await consultarMotor(pagina.id, {
      accion,
      ...rango,
      fecha: datos.fecha,
      hora: datos.hora,
      mail,
      nueva,
      link,
      linkReservas: pagina.tokenFormulario ? linkReservas(pagina.tokenFormulario) : "",
    })) as { ok?: boolean; motivo?: string; estado?: string };
    olvidarHorarios(pagina.id);
    if (r?.ok === true) {
      if (accion === "confirmar") return { resultado: "confirmado" as const };
      if (accion === "cancelar") return { resultado: "cancelado" as const };
      return { resultado: "cambiado" as const, link };
    }
    if (r?.motivo === "ocupado") return { resultado: "ocupado" as const };
    if (r?.motivo === "cancelado") return { resultado: "ya-cancelado" as const };
    if (r?.motivo === "paso") return { resultado: "paso" as const };
    if (r?.motivo === "no-existe") return { resultado: "no-existe" as const };
    throw new Error("n8n no confirmó el cambio del turno");
  });
}
