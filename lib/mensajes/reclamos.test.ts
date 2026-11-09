// Pruebas de lib/mensajes/reclamos.ts (npm test).
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { agruparReclamos, type MensajeReclamo } from "./reclamos.ts";

const AHORA = Date.parse("2026-11-08T15:00:00-03:00");
const hace = (dias: number, horas = 0) => new Date(AHORA - dias * 86400_000 - horas * 3600_000).toISOString();
const m = (id: string, fecha: string, extra: Partial<MensajeReclamo> = {}): MensajeReclamo => ({
  id,
  canal: "whatsapp",
  contacto: "5491155550000",
  nombre: null,
  texto: `texto ${id}`,
  fecha,
  ...extra,
});

test("varios mensajes de queja seguidos son un solo reclamo (con el id del primero)", () => {
  const r = agruparReclamos([m("b", hace(1, 2), { nombre: "Laura" }), m("a", hace(1, 3)), m("c", hace(0, 1))], AHORA);
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].id, r[0].nombre, r[0].texto, r[0].fecha], ["a", "Laura", "texto a / texto b / texto c", hace(1, 3)]);
});

test("después de 3 días sin quejas, es otro reclamo; cada persona y canal por separado", () => {
  const r = agruparReclamos(
    [
      m("a", hace(6)),
      m("b", hace(1)),
      m("c", hace(2), { contacto: "549110000" }),
      m("d", hace(2), { canal: "instagram", contacto: "5491155550000" }),
    ],
    AHORA,
  );
  assert.deepEqual(r.map((x) => x.id), ["a", "c", "d", "b"]);
});

test("solo los que empezaron en la última semana (los más viejos sirven para agrupar)", () => {
  // Empezó hace 9 días y siguió hasta hace 2: es el mismo reclamo, viejo; no se devuelve otra vez.
  assert.deepEqual(agruparReclamos([m("a", hace(9)), m("b", hace(7)), m("c", hace(5)), m("d", hace(2))], AHORA), []);
  assert.deepEqual(agruparReclamos([m("a", hace(8)), m("b", hace(2))], AHORA).map((x) => x.id), ["b"]);
});
