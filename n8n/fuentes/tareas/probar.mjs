// Prueba el código compartido para anotar tareas en la planilla de pendientes.
//   node n8n/fuentes/tareas/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

prueba("pestaña: la del link, la de pendientes o la única (si hay varias, no adivina)", () => {
  const elegir = (titulos, pendientesGid = "") =>
    correr("elegir-pestania.js", {
      entrada: items({ sheets: titulos.map((title, sheetId) => ({ properties: { sheetId, title } })) }),
      nodos: { "Datos de la configuración": items({ pendientesGid }) },
    })[0].json.hoja;
  assert.equal(elegir(["Ventas", "Cobros", "Pendientes"]), "'Pendientes'");
  assert.equal(elegir(["Ventas", "Tareas de Ana"]), "'Tareas de Ana'");
  assert.equal(elegir(["Hoja 1"]), "'Hoja 1'");
  assert.equal(elegir(["Ventas", "Cobros"], "1"), "'Cobros'");
  assert.throws(() => elegir(["Ventas", "Cobros"]), /^Error: vz: No encontramos la pestaña de pendientes/);
});

const armar = (encabezados, tareas) =>
  correr("armar-filas.js", {
    entrada: items(encabezados === null ? { range: "A1:Z1" } : { values: [encabezados] }),
    nodos: { "Qué anotar": items({ tareas }), "Elegir la pestaña de pendientes": items({ hoja: "'Pendientes'" }) },
  })[0].json;
prueba("filas: planilla vacía con los títulos del modelo, sin fórmulas", () => {
  const r = armar(null, [{ detalle: "=Llamar  a\nAna", vence: "2026-11-02" }]);
  assert.equal(r.hoja, "'Pendientes'");
  assert.deepEqual(r.cuerpo.values, [
    ["Fecha", "Detalle", "Vence", "Estado"],
    [hoy, "'=Llamar a Ana", "2026-11-02", "Pendiente"],
  ]);
});
prueba("filas: siguen los títulos de la planilla (y sin vence, hoy)", () => {
  const r = armar(["Tarea", "Responsable", "Vencimiento", "Estado"], [{ detalle: "Preparar el pedido" }, { detalle: "Otra", vence: "2026-11-03" }]);
  assert.deepEqual(r.cuerpo.values, [
    ["Preparar el pedido", "", hoy, "Pendiente"],
    ["Otra", "", "2026-11-03", "Pendiente"],
  ]);
  // Títulos que no se parecen a los de pendientes: en el orden del modelo.
  assert.deepEqual(armar(["A", "B"], [{ detalle: "x", vence: hoy }]).cuerpo.values, [[hoy, "x", hoy, "Pendiente"]]);
});

prueba("si fallan, se sigue con el error", () => {
  assert.deepEqual(correr("fallaron.js", { entrada: items({ error: { message: "403" } }), previo: "Anotar en pendientes" })[0].json, {
    tareasFallaron: true,
    paso: "Anotar en pendientes",
    error: "403",
  });
});

terminar();
