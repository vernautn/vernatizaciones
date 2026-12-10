import assert from "node:assert/strict";
import { test } from "node:test";
import { dentroDelRango, fechaValida, rangoDeFechas } from "./fechas.ts";

test("las fechas se leen en hora de Argentina e incluyen el día entero", () => {
  const r = rangoDeFechas("2026-12-01", "2026-12-03");
  assert.equal(r.desde, "2026-12-01T03:00:00.000Z");
  assert.equal(r.hasta, "2026-12-04T03:00:00.000Z");
  // 23:59 del 3 en Argentina = 02:59 del 4 en UTC: entra.
  assert.ok(dentroDelRango("2026-12-04T02:59:00Z", r));
  // 00:00 del 4 en Argentina: ya no.
  assert.ok(!dentroDelRango("2026-12-04T03:00:00Z", r));
  // 23:30 del 30/11 en Argentina: no.
  assert.ok(!dentroDelRango("2026-12-01T02:30:00Z", r));
});

test("un solo extremo deja el otro abierto, y al revés se dan vuelta", () => {
  assert.deepEqual(rangoDeFechas(null, "2026-12-03"), { desde: null, hasta: "2026-12-04T03:00:00.000Z" });
  assert.deepEqual(rangoDeFechas("2026-12-03", ""), { desde: "2026-12-03T03:00:00.000Z", hasta: null });
  assert.deepEqual(rangoDeFechas("2026-12-05", "2026-12-01"), rangoDeFechas("2026-12-01", "2026-12-05"));
});

test("fechas inválidas no cuentan", () => {
  assert.equal(fechaValida("2026-02-30"), null);
  assert.equal(fechaValida("10/12/2026"), null);
  assert.equal(fechaValida("2026-12-10"), "2026-12-10");
  assert.deepEqual(rangoDeFechas("cualquiera", null), { desde: null, hasta: null });
});
