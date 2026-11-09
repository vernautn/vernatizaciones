// Pruebas de lib/turnos/token.ts (npm test).
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { firmaDeTurnoCorrecta, leerTokenTurno, tokenTurno } from "./token.ts";

const SECRETO = "secreto-de-prueba";
const ID = "17927037-BE52-48d6-bcfb-2a42dff5d535";

test("el token lleva la automatización, el día y la hora, y la firma depende del mail", () => {
  const token = tokenTurno(SECRETO, ID, "2026-11-10", "10:30", " Ana@Mail.com ");
  assert.match(token, /^17927037-be52-48d6-bcfb-2a42dff5d535\.202611101030\.[A-Za-z0-9_-]{22}$/);
  const leido = leerTokenTurno(token);
  assert.ok(leido);
  assert.deepEqual({ ...leido, firma: "" }, { id: ID.toLowerCase(), fecha: "2026-11-10", hora: "10:30", firma: "" });
  assert.equal(firmaDeTurnoCorrecta(SECRETO, leido, "ana@mail.com"), true);
  assert.equal(firmaDeTurnoCorrecta(SECRETO, leido, "otra@mail.com"), false);
  assert.equal(firmaDeTurnoCorrecta("otro-secreto", leido, "ana@mail.com"), false);
  // Otro día u hora: otra firma.
  assert.equal(firmaDeTurnoCorrecta(SECRETO, { ...leido, hora: "11:00" }, "ana@mail.com"), false);
});

test("tokens que no son nuestros", () => {
  for (const malo of ["", "x.y.z", `${ID}.202613101030.${"a".repeat(22)}`, `${ID}.2026111010.${"a".repeat(22)}`, `${ID}.202611101030.corta`]) {
    assert.equal(leerTokenTurno(malo), null, malo);
  }
});
