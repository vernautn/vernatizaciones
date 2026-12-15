import assert from "node:assert/strict";
import { test } from "node:test";
import { detalleDeError, planillaSinAcceso } from "./errores.ts";

test("una planilla que no se eligió con el selector se explica", () => {
  assert.equal(planillaSinAcceso("Leer la planilla de stock", "404 - Requested entity was not found."), true);
  assert.equal(
    planillaSinAcceso("Leer el stock", "The caller does not have permission (https://sheets.googleapis.com/v4/…)"),
    true,
  );
  assert.match(detalleDeError("alerta-stock-bajo", "Leer la planilla de stock", "Forbidden"), /Elegir en Google Drive/);
});

test("otros errores siguen como antes", () => {
  assert.equal(planillaSinAcceso("Buscar los pagos", "404 - not found"), false);
  assert.equal(planillaSinAcceso("Leer la planilla de stock", "ECONNRESET"), false);
  assert.match(detalleDeError("alerta-stock-bajo", "Leer la planilla de stock", "ECONNRESET"), /No pudimos abrir tu planilla de stock/);
  assert.equal(detalleDeError("alerta-stock-bajo", "Leer la planilla de stock", "vz: Mensaje propio"), "Mensaje propio");
});
