import { createHmac, timingSafeEqual } from "node:crypto";

/*
  El link de cada presupuesto (/presupuesto/<token>), el que le llega al
  cliente por mail. El token es «<id de la automatización>.<N°>.<firma>»: la
  firma (HMAC con el secreto de la web) incluye el mail del cliente, así que
  nadie puede armar el link de otro presupuesto, y si en la planilla cambia el
  mail, el link viejo deja de andar. No va ningún dato personal en el link.
  Sin dependencias: lo prueba lib/presupuestos/token.test.ts.
*/

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const NUMERO_PRESUPUESTO = /^[A-Za-z0-9_-]{1,20}$/;
const FIRMA = /^[A-Za-z0-9_-]{22}$/;

export interface TokenPresupuesto {
  id: string;
  numero: string;
  firma: string;
}

export function firmaPresupuesto(secreto: string, id: string, numero: string, mail: string) {
  return createHmac("sha256", secreto)
    .update(`presupuesto|${id.toLowerCase()}|${numero}|${mail.trim().toLowerCase()}`)
    .digest("base64url")
    .slice(0, 22);
}

export function tokenPresupuesto(secreto: string, id: string, numero: string, mail: string) {
  return `${id.toLowerCase()}.${numero}.${firmaPresupuesto(secreto, id, numero, mail)}`;
}

/** Las partes del token, o null si no tiene la forma de uno nuestro. */
export function leerTokenPresupuesto(token: string): TokenPresupuesto | null {
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  const [id, numero, firma] = partes;
  if (!ID.test(id) || !NUMERO_PRESUPUESTO.test(numero) || !FIRMA.test(firma)) return null;
  return { id: id.toLowerCase(), numero, firma };
}

/** Si la firma del token corresponde a ese presupuesto y ese mail. */
export function firmaCorrecta(secreto: string, token: TokenPresupuesto, mail: string) {
  if (!secreto || !mail) return false;
  const esperada = Buffer.from(firmaPresupuesto(secreto, token.id, token.numero, mail));
  const recibida = Buffer.from(token.firma);
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}
