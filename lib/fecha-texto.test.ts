import assert from "node:assert/strict";
import { test } from "node:test";
import { aTextoArgentino, conBarras, deTextoArgentino } from "./fecha-texto.ts";

test("de AAAA-MM-DD a dd/mm/aaaa y vuelta", () => {
  assert.equal(aTextoArgentino("2026-12-10"), "10/12/2026");
  assert.equal(aTextoArgentino(""), "");
  assert.equal(deTextoArgentino("10/12/2026"), "2026-12-10");
  assert.equal(deTextoArgentino("1/2/2026"), "2026-02-01");
  assert.equal(deTextoArgentino("01-02-2026"), "2026-02-01");
});

test("día primero: 03/04 es 3 de abril", () => {
  assert.equal(deTextoArgentino("03/04/2026"), "2026-04-03");
});

test("fechas que no existen o incompletas no valen", () => {
  assert.equal(deTextoArgentino("31/02/2026"), null);
  assert.equal(deTextoArgentino("13/13/2026"), null);
  assert.equal(deTextoArgentino("10/12"), null);
  assert.equal(deTextoArgentino("10/12/26"), null);
});

test("las barras se ponen solas al escribir números", () => {
  assert.equal(conBarras("1"), "1");
  assert.equal(conBarras("101"), "10/1");
  assert.equal(conBarras("10122026"), "10/12/2026");
  assert.equal(conBarras("101220269"), "10/12/2026");
  assert.equal(conBarras("1/2/2026"), "1/2/2026");
});
