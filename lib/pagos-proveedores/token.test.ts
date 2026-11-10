// Pruebas de lib/pagos-proveedores/token.ts (npm test).
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { firmaCorrectaPagos, leerTokenPagos, quienEs, rolDe, tokenPagos } from "./token.ts";

const SECRETO = "secreto-de-prueba";
const ID = "0b7e3c1a-2d4f-4e6a-9b8c-1f2e3d4c5b6a";

test("el token se lee y su firma corresponde al rol, al vencimiento y al mail", () => {
  const token = tokenPagos(SECRETO, ID, "a", "2026-11-23", "Dueña@Ejemplo.com ");
  assert.match(token, /^0b7e3c1a-2d4f-4e6a-9b8c-1f2e3d4c5b6a\.a20261123\.[A-Za-z0-9_-]{22}$/);
  const leido = leerTokenPagos(token)!;
  assert.deepEqual({ id: leido.id, rol: leido.rol, vence: leido.vence }, { id: ID, rol: "a", vence: "2026-11-23" });
  assert.equal(firmaCorrectaPagos(SECRETO, leido, "dueña@ejemplo.com"), true);
  // Otro mail, otro rol, otro vencimiento u otro secreto: no.
  assert.equal(firmaCorrectaPagos(SECRETO, leido, "otra@ejemplo.com"), false);
  assert.equal(firmaCorrectaPagos(SECRETO, { ...leido, rol: "ap" }, "dueña@ejemplo.com"), false);
  assert.equal(firmaCorrectaPagos(SECRETO, { ...leido, vence: "2026-12-31" }, "dueña@ejemplo.com"), false);
  assert.equal(firmaCorrectaPagos("otro", leido, "dueña@ejemplo.com"), false);
  assert.equal(firmaCorrectaPagos("", leido, "dueña@ejemplo.com"), false);
});

test("lo que no tiene la forma de un token nuestro no se lee", () => {
  const firma = "a".repeat(22);
  for (const malo of ["", "abc", `${ID}.a20261123`, `${ID}.x20261123.${firma}`, `${ID}.a2026112.${firma}`, `${ID}.a20261399.${firma}`, `no-es-uuid.a20261123.${firma}`, `${ID}.p20261123.corta`]) {
    assert.equal(leerTokenPagos(malo), null, malo);
  }
});

test("quién es: el mail de la configuración con ese rol", () => {
  const aprobadores = ["duena@ejemplo.com", "socio@ejemplo.com"];
  const pagadores = ["admin@ejemplo.com", "socio@ejemplo.com"];
  assert.equal(rolDe("Socio@Ejemplo.com", aprobadores, pagadores), "ap");
  assert.equal(rolDe("admin@ejemplo.com", aprobadores, pagadores), "p");
  assert.equal(rolDe("nadie@ejemplo.com", aprobadores, pagadores), null);
  const deLaDuena = leerTokenPagos(tokenPagos(SECRETO, ID, "a", "2026-11-23", "duena@ejemplo.com"))!;
  assert.equal(quienEs(SECRETO, deLaDuena, aprobadores, pagadores), "duena@ejemplo.com");
  // Si la sacan de los que aprueban, su link deja de andar; si ahora también paga, el link viejo (solo «a») tampoco.
  assert.equal(quienEs(SECRETO, deLaDuena, ["socio@ejemplo.com"], pagadores), null);
  assert.equal(quienEs(SECRETO, deLaDuena, aprobadores, [...pagadores, "duena@ejemplo.com"]), null);
});
