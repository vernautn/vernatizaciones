import { createHmac, timingSafeEqual } from "node:crypto";

/*
  El link de «Pagos a proveedores» (/pagos/<token>): le llega por mail a cada
  persona que aprueba o que paga. El token es «<id de la automatización>.<rol><vence>.<firma>»:
  - rol: «a» (aprueba), «p» (registra los pagos) o «ap» (las dos cosas);
  - vence: AAAAMMDD, el último día en que sirve (cada mail trae uno nuevo);
  - firma: HMAC con el secreto de la web sobre todo eso y el mail de la persona.
  El mail no va en el link: la web prueba con los mails de la configuración y
  así sabe quién es (si la empresa saca a alguien de la lista, su link deja de
  andar). Sin dependencias: lo prueba lib/pagos-proveedores/token.test.ts.
*/

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROL_Y_VENCE = /^(a|p|ap)(\d{8})$/;
const FIRMA = /^[A-Za-z0-9_-]{22}$/;

export type RolPagos = "a" | "p" | "ap";

export interface TokenPagos {
  id: string;
  rol: RolPagos;
  /** AAAA-MM-DD */
  vence: string;
  firma: string;
}

const compacta = (fecha: string) => fecha.replace(/-/g, "");

export function firmaPagos(secreto: string, id: string, rol: RolPagos, vence: string, mail: string) {
  return createHmac("sha256", secreto)
    .update(`pagos-proveedores|${id.toLowerCase()}|${rol}|${compacta(vence)}|${mail.trim().toLowerCase()}`)
    .digest("base64url")
    .slice(0, 22);
}

export function tokenPagos(secreto: string, id: string, rol: RolPagos, vence: string, mail: string) {
  return `${id.toLowerCase()}.${rol}${compacta(vence)}.${firmaPagos(secreto, id, rol, vence, mail)}`;
}

/** Las partes del token, o null si no tiene la forma de uno nuestro. */
export function leerTokenPagos(token: string): TokenPagos | null {
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  const [id, rolYVence, firma] = partes;
  const m = rolYVence.match(ROL_Y_VENCE);
  if (!ID.test(id) || !m || !FIRMA.test(firma)) return null;
  const vence = `${m[2].slice(0, 4)}-${m[2].slice(4, 6)}-${m[2].slice(6, 8)}`;
  if (Number.isNaN(Date.parse(`${vence}T00:00:00Z`))) return null;
  return { id: id.toLowerCase(), rol: m[1] as RolPagos, vence, firma };
}

/** Si la firma del token corresponde a ese mail. */
export function firmaCorrectaPagos(secreto: string, token: TokenPagos, mail: string) {
  if (!secreto || !mail) return false;
  const esperada = Buffer.from(firmaPagos(secreto, token.id, token.rol, token.vence, mail));
  const recibida = Buffer.from(token.firma);
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}

/** El rol que le toca a un mail según las dos listas de la configuración (o null si no está en ninguna). */
export function rolDe(mail: string, aprobadores: string[], pagadores: string[]): RolPagos | null {
  const m = mail.trim().toLowerCase();
  const aprueba = aprobadores.some((x) => x.trim().toLowerCase() === m);
  const paga = pagadores.some((x) => x.trim().toLowerCase() === m);
  return aprueba && paga ? "ap" : aprueba ? "a" : paga ? "p" : null;
}

/** Quién es el dueño del link: el mail de la configuración cuya firma coincide y que todavía tiene ese rol. */
export function quienEs(secreto: string, token: TokenPagos, aprobadores: string[], pagadores: string[]): string | null {
  for (const mail of new Set([...aprobadores, ...pagadores].map((m) => m.trim().toLowerCase()))) {
    if (firmaCorrectaPagos(secreto, token, mail) && rolDe(mail, aprobadores, pagadores) === token.rol) return mail;
  }
  return null;
}
