// Pruebas de lib/datos/salud.ts (npm test).
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { pideAtencion, saludDe, type DatosSalud } from "./salud.ts";

const AHORA = Date.parse("2026-11-07T20:00:00.000Z");
const hace = (minutos: number) => new Date(AHORA - minutos * 60_000).toISOString();
const base: DatosSalud = {
  estado: "activa",
  frecuencia: "dia",
  creadaEl: hace(10 * 24 * 60),
  ultimaVueltaEl: hace(60),
  ultimaVueltaOk: true,
  ultimaEjecucionEl: hace(60),
  reintentoEl: null,
  ultimoRegistro: { fecha: hace(60), resultado: "ok", detalle: "Listo" },
  pendientes: 0,
};

test("funciona bien si corrió a tiempo y salió bien", () => {
  assert.deepEqual(saludDe(base, AHORA), { nivel: "bien", ultima: hace(60) });
  assert.equal(pideAtencion(saludDe(base, AHORA)), false);
});

test("en pausa no se revisa nada más", () => {
  assert.deepEqual(saludDe({ ...base, estado: "pausada", pendientes: 3 }, AHORA), { nivel: "pausada" });
});

test("primero, lo que la empresa tiene que hacer: conectar una cuenta", () => {
  const s = saludDe({ ...base, faltaCuenta: "Google", reintentoEl: hace(-10) }, AHORA);
  assert.deepEqual(s, { nivel: "problema", motivo: "cuenta", cuenta: "Google" });
});

test("avisa lo que quedó esperando al motor", () => {
  assert.deepEqual(saludDe({ ...base, pendientes: 2 }, AHORA), { nivel: "atencion", motivo: "pendientes", cantidad: 2 });
});

test("un error de la última semana es un problema; uno viejo, no", () => {
  const conError = { ...base, ultimoRegistro: { fecha: hace(30), resultado: "error" as const, detalle: "No pudimos abrir tu planilla." } };
  assert.deepEqual(saludDe(conError, AHORA), {
    nivel: "problema",
    motivo: "error",
    detalle: "No pudimos abrir tu planilla.",
    fecha: hace(30),
  });
  const viejo = { ...base, frecuencia: undefined, ultimoRegistro: { ...conError.ultimoRegistro, fecha: hace(8 * 24 * 60) } };
  assert.equal(saludDe(viejo, AHORA).nivel, "bien");
});

test("si hay un reintento programado, lo dice (con el error que lo causó)", () => {
  const s = saludDe(
    { ...base, reintentoEl: hace(-10), ultimoRegistro: { fecha: hace(5), resultado: "error", detalle: "Google no respondió." } },
    AHORA,
  );
  assert.deepEqual(s, { nivel: "atencion", motivo: "reintento", cuando: hace(-10), detalle: "Google no respondió." });
});

test("avisa si está atrasada según cada cuánto corre", () => {
  assert.deepEqual(saludDe({ ...base, ultimaVueltaEl: hace(27 * 60), ultimaEjecucionEl: hace(27 * 60) }, AHORA), {
    nivel: "atencion",
    motivo: "atrasada",
    ultima: hace(27 * 60),
  });
  // La que revisa cada pocos minutos: con media hora no alcanza para avisar, con una hora sí.
  const minutos = { ...base, frecuencia: "minutos" as const, ultimaEjecucionEl: hace(3 * 24 * 60) };
  assert.equal(saludDe({ ...minutos, ultimaVueltaEl: hace(30) }, AHORA).nivel, "bien");
  assert.equal(saludDe({ ...minutos, ultimaVueltaEl: hace(60) }, AHORA).nivel, "atencion");
  // Recién activada: todavía no le tocó.
  const nueva = { ...base, creadaEl: hace(120), ultimaVueltaEl: null, ultimaVueltaOk: null, ultimaEjecucionEl: null, ultimoRegistro: undefined };
  assert.deepEqual(saludDe(nueva, AHORA), { nivel: "bien", ultima: null });
  assert.equal(saludDe({ ...nueva, creadaEl: hace(2 * 24 * 60) }, AHORA).nivel, "atencion");
  // Las que corren cuando llega algo nunca están atrasadas.
  assert.equal(saludDe({ ...nueva, frecuencia: undefined, creadaEl: hace(30 * 24 * 60) }, AHORA).nivel, "bien");
});

test("avisa si la última vuelta se cortó sin anotar nada", () => {
  const cortada = { ...base, ultimaVueltaEl: hace(10), ultimaVueltaOk: false, ultimaEjecucionEl: hace(24 * 60) };
  assert.deepEqual(saludDe(cortada, AHORA), { nivel: "atencion", motivo: "cortada", fecha: hace(10) });
  // Si después anotó algo, ya pasó.
  assert.equal(saludDe({ ...cortada, ultimaEjecucionEl: hace(5) }, AHORA).nivel, "bien");
});
