// Pruebas de lib/presupuestos/token.ts (npm test).
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { firmaCorrecta, leerTokenPresupuesto, tokenPresupuesto } from "./token.ts";

const SECRETO = "secreto-de-prueba";
const ID = "0b7e3c1a-2d4f-4e6a-9b8c-1f2e3d4c5b6a";

test("el token se lee y su firma corresponde al presupuesto y al mail", () => {
  const token = tokenPresupuesto(SECRETO, ID, "12", "Ana@Ejemplo.com ");
  assert.match(token, /^0b7e3c1a-2d4f-4e6a-9b8c-1f2e3d4c5b6a\.12\.[A-Za-z0-9_-]{22}$/);
  const leido = leerTokenPresupuesto(token);
  assert.deepEqual(leido && { id: leido.id, numero: leido.numero }, { id: ID, numero: "12" });
  assert.equal(firmaCorrecta(SECRETO, leido!, "ana@ejemplo.com"), true);
  // Otro mail, otro número u otro secreto: no.
  assert.equal(firmaCorrecta(SECRETO, leido!, "otra@ejemplo.com"), false);
  assert.equal(firmaCorrecta("otro", leido!, "ana@ejemplo.com"), false);
  assert.equal(firmaCorrecta(SECRETO, { ...leido!, numero: "13" }, "ana@ejemplo.com"), false);
  assert.equal(firmaCorrecta("", leido!, "ana@ejemplo.com"), false);
});

test("lo que no tiene la forma de un token nuestro no se lee", () => {
  for (const malo of ["", "abc", `${ID}.12`, `${ID}.1/2.${"a".repeat(22)}`, `no-es-uuid.12.${"a".repeat(22)}`, `${ID}.12.corta`]) {
    assert.equal(leerTokenPresupuesto(malo), null, malo);
  }
});
