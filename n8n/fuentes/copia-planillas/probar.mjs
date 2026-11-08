// Prueba el código de los nodos Code con planillas y copias simuladas.
//   node n8n/fuentes/copia-planillas/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));

const celda = (v) =>
  v === null ? {} : { userEnteredValue: typeof v === "number" ? { numberValue: v } : String(v).startsWith("=") ? { formulaValue: v } : { stringValue: v } };
const pestania = (sheetId, title, filas, extra = {}) => ({
  properties: { sheetId, title, sheetType: "GRID", gridProperties: { rowCount: 1000, columnCount: 26, frozenRowCount: 1 }, ...extra },
  data: [{ rowData: filas.map((f) => ({ values: f.map(celda) })) }],
});

const unaPorPlanilla = correr("una-por-planilla.js", {
  entrada: items({ planillas: [{ id: "P1", usos: [] }, { id: "P2", usos: [], copiaId: "C2" }, { id: "P3", usos: [] }] }),
});

const leidas = items(
  {
    properties: { title: "Ventas", locale: "es_AR", timeZone: "America/Argentina/Buenos_Aires" },
    sheets: [
      pestania(0, "Hoja 1", [["Fecha", "Monto"], ["2026-11-01", 1500], [null, "=SUM(B2:B2)"]]),
      { properties: { sheetId: 9, title: "Gráfico", sheetType: "OBJECT" } },
    ],
  },
  {
    properties: { title: "Gastos", locale: "es_AR", timeZone: "America/Argentina/Buenos_Aires" },
    sheets: [pestania(0, "Gastos", [["Proveedor"], ["Los Andes"]]), pestania(4, "Vacía", [])],
  },
  { error: { message: "403 - The caller does not have permission" } },
);
const preparar = () => correr("preparar-copia.js", { entrada: leidas, nodos: { "Una por planilla": unaPorPlanilla } });

prueba("una por planilla, con su copia si ya tiene", () => {
  assert.deepEqual(unaPorPlanilla.map((i) => i.json), [
    { id: "P1", copiaId: "" },
    { id: "P2", copiaId: "C2" },
    { id: "P3", copiaId: "" },
  ]);
});

prueba("preparar: cuenta las celdas con datos de cada pestaña (sin los gráficos)", () => {
  const [p1, p2, p3] = preparar().map((i) => i.json);
  assert.deepEqual(p1.porPestania, { "Hoja 1": 5 });
  assert.equal(p1.celdas, 5);
  assert.deepEqual(p1.formato, { locale: "es_AR", timeZone: "America/Argentina/Buenos_Aires" });
  assert.deepEqual(p2.porPestania, { Gastos: 2, Vacía: 0 });
  assert.match(p3.error, /^No pudimos leerla \(403/);
});

prueba("preparar: si Google dejó de dar permiso, corta", () => {
  assert.throws(
    () => correr("preparar-copia.js", {
      entrada: items({ error: { message: 'The credential "Google Sheets · B" needs to be reconnected.' } }),
      nodos: { "Una por planilla": unaPorPlanilla.slice(0, 1) },
    }),
    /needs to be reconnected/,
  );
});

// Lo que devuelve «Crear o abrir la copia»: P1 recién creada; P2 ya tenía copia (con una pestaña que sobra).
const abiertas = items(
  { spreadsheetId: "C1", sheets: [{ properties: { sheetId: 0, title: "Sheet1" } }] },
  {
    spreadsheetId: "C2",
    updatedSpreadsheet: { sheets: [{ properties: { sheetId: 0, title: "Gastos" } }, { properties: { sheetId: 7, title: "Vieja" } }] },
  },
  { error: { message: "404" } },
);
const armar = (abiertasPara = abiertas) =>
  correr("armar-cambios.js", {
    entrada: abiertasPara,
    nodos: { "Preparar la copia": preparar(), "Leer la planilla": leidas },
  }).map((i) => i.json);

prueba("armar los cambios: mismas pestañas, datos y fórmulas, en un solo pedido", () => {
  const [c1, c2, c3] = armar();
  assert.equal(c1.copiaId, "C1");
  assert.deepEqual(c1.requests[0], {
    updateSpreadsheetProperties: { properties: { locale: "es_AR", timeZone: "America/Argentina/Buenos_Aires" }, fields: "locale,timeZone" },
  });
  const agregar = c1.requests.find((r) => r.addSheet);
  assert.deepEqual(agregar.addSheet.properties, {
    sheetId: 1000,
    title: "Hoja 1",
    gridProperties: { rowCount: 1000, columnCount: 26, frozenRowCount: 1, frozenColumnCount: 0 },
  });
  assert.deepEqual(c1.requests.find((r) => r.deleteSheet), { deleteSheet: { sheetId: 0 } }, "la pestaña que trae una planilla nueva");
  const datos = c1.requests.find((r) => r.updateCells).updateCells;
  assert.deepEqual(datos.range, { sheetId: 1000 });
  assert.equal(datos.fields, "userEnteredValue");
  assert.deepEqual(datos.rows[2].values, [{}, { userEnteredValue: { formulaValue: "=SUM(B2:B2)" } }]);
  // El orden importa: pestañas, después borrar, después datos.
  const tipos = c1.requests.map((r) => Object.keys(r)[0]);
  assert.deepEqual(tipos, ["updateSpreadsheetProperties", "addSheet", "deleteSheet", "updateCells"]);

  assert.ok(c2.requests.some((r) => r.updateSheetProperties?.properties.sheetId === 0), "reusa la pestaña Gastos");
  assert.ok(c2.requests.some((r) => r.addSheet?.properties.title === "Vacía"));
  assert.ok(c2.requests.some((r) => r.deleteSheet?.sheetId === 7), "borra la pestaña Vieja");
  const vacia = c2.requests.filter((r) => r.updateCells).at(-1).updateCells;
  assert.equal(vacia.rows, undefined, "una pestaña vacía se limpia sin filas");
  assert.match(c3.error, /^No pudimos leerla/, "la que no se pudo leer sigue con su error");
  assert.deepEqual(c3.requests, []);
});

prueba("armar los cambios: si la copia anotada ya no existe, se olvida", () => {
  const [, c2] = armar(items(abiertas[0].json, { error: { message: "404 - Requested entity was not found." } }, abiertas[2].json));
  assert.equal(c2.perdida, true);
  assert.match(c2.error, /ya no existe/);
});

const verificar = (copias, copiadas = items({}, {}, { error: { message: "404" } })) =>
  correr("verificar.js", {
    entrada: items(...copias),
    nodos: { "Armar los cambios": items(...armar()), "Copiar los datos": copiadas },
  })[0].json;

prueba("verificar: compara cada pestaña de la copia con la original", () => {
  const r = verificar([
    { sheets: [pestania(1000, "Hoja 1", [["Fecha", "Monto"], ["2026-11-01", 1500], [null, "=SUM(B2:B2)"]])] },
    { sheets: [pestania(0, "Gastos", [["Proveedor"], ["Los Andes"]]), pestania(1000, "Vacía", [])] },
    { error: { message: "404" } },
  ]);
  assert.equal(r.resultado, "error", "una de las tres no se pudo leer");
  assert.match(r.detalle, /^Copiamos y verificamos 2 de 3 planillas\. Una planilla: No pudimos leerla \(403/);
  const copias = JSON.parse(r.copias);
  assert.deepEqual(copias.map((c) => [c.planilla_id, c.copia_id, c.verificada, c.celdas]), [
    ["P1", "C1", true, 5],
    ["P2", "C2", true, 2],
  ]);
});

prueba("verificar: si la copia no coincide, no la da por buena", () => {
  const r = verificar([
    { sheets: [pestania(1000, "Hoja 1", [["Fecha", "Monto"]])] },
    { sheets: [pestania(0, "Gastos", [["Proveedor"], ["Los Andes"]]), pestania(1000, "Vacía", []), pestania(7, "Vieja", [["x"]])] },
    { error: { message: "404" } },
  ]);
  assert.match(r.detalle, /«Ventas»: La copia no coincide con la original en «Hoja 1»\./);
  assert.match(r.detalle, /«Gastos»: La copia no coincide con la original en «Vieja»\./);
  assert.deepEqual(JSON.parse(r.copias).map((c) => c.verificada), [false, false]);
});

prueba("verificar: nota un valor cambiado aunque la cantidad de celdas sea la misma", () => {
  const r = verificar([
    { sheets: [pestania(1000, "Hoja 1", [["Fecha", "Monto"], ["2026-11-01", 1600], [null, "=SUM(B2:B2)"]])] },
    { sheets: [pestania(0, "Gastos", [["Proveedor"], ["Los Andes"], [null, null]]), pestania(1000, "Vacía", [[null]])] },
    { error: { message: "404" } },
  ]);
  assert.match(r.detalle, /«Ventas»: La copia no coincide con la original en «Hoja 1»./);
  assert.doesNotMatch(r.detalle, /«Gastos»/, "filas o celdas vacías de más al final no cuentan como diferencia");
});

prueba("verificar: todo bien", () => {
  const sinLaTercera = items(...armar().slice(0, 2));
  const r = correr("verificar.js", {
    entrada: items(
      { sheets: [pestania(1000, "Hoja 1", [["Fecha", "Monto"], ["2026-11-01", 1500], [null, "=SUM(B2:B2)"]])] },
      { sheets: [pestania(0, "Gastos", [["Proveedor"], ["Los Andes"]]), pestania(1000, "Vacía", [])] },
    ),
    nodos: { "Armar los cambios": sinLaTercera, "Copiar los datos": items({}, {}) },
  })[0].json;
  assert.equal(r.resultado, "ok");
  assert.equal(r.detalle, "Copiamos y verificamos 2 planillas (7 celdas con datos): las copias coinciden con las originales.");
});

prueba("armar el detalle", () => {
  assert.match(correr("armar-detalle.js")[0].json.detalle, /^Tus automatizaciones no usan planillas/);
  const d = correr("armar-detalle.js", { nodos: { "Verificar las copias": items({ resultado: "ok", detalle: "Listo" }) } })[0].json;
  assert.deepEqual(d, { resultado: "ok", detalle: "Listo" });
});

terminar();
