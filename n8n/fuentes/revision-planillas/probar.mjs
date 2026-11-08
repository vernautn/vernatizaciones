// Prueba el código de los nodos Code con planillas simuladas.
//   node n8n/fuentes/revision-planillas/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));

const gastos = { automatizacion: "Vencimientos a proveedores", campo: "Planilla de gastos", columnas: ["Proveedor", "Comprobante", "Vencimiento", "Monto", "Estado"] };
const ventas = { automatizacion: "Resumen diario del negocio", campo: "Planilla de ventas", columnas: ["Fecha", "Cliente", "Monto"] };
const respuesta = {
  planillas: [
    { id: "P1", usos: [{ ...gastos, gid: "0", pausada: false }] },
    { id: "P2", usos: [{ ...ventas, gid: "", pausada: false }, { ...gastos, gid: "77", pausada: false }] },
    { id: "P3", usos: [{ ...ventas, gid: "", pausada: true }] },
    { id: "P4", usos: [{ ...ventas, gid: "", pausada: false }] },
  ],
};
const unaPorPlanilla = () => correr("una-por-planilla.js", { entrada: items(respuesta) });

prueba("una por planilla, sin las de automatizaciones en pausa", () => {
  assert.deepEqual(unaPorPlanilla().map((i) => i.json.id), ["P1", "P2", "P4"]);
});

// Lo que devuelve «Abrir la planilla» para P1, P2 y P4.
const abiertas = items(
  { properties: { title: "Gastos" }, sheets: [{ properties: { sheetId: 0, title: "Gastos 2026" } }] },
  { properties: { title: "Ventas" }, sheets: [{ properties: { sheetId: 0, title: "Hoja 1" } }, { properties: { sheetId: 5, title: "Mayo's" } }] },
  { error: { message: "403 - The caller does not have permission" } },
);
const elegir = () => correr("elegir-pestanias.js", { entrada: abiertas, nodos: { "Una por planilla": unaPorPlanilla() } });

prueba("elige las pestañas: la del link, o todas si no dice", () => {
  const [p1, p2, p4] = elegir().map((i) => i.json);
  assert.deepEqual(p1.rangos, ["'Gastos 2026'!1:1"]);
  assert.deepEqual(p2.rangos, ["'Hoja 1'!1:1", "'Mayo''s'!1:1"]);
  assert.equal(p2.usos[1].falta, true, "la pestaña 77 ya no existe");
  assert.match(p4.error, /403/);
  assert.deepEqual(p4.rangos, ["A1"]);
});

prueba("si Google dejó de dar permiso, corta para que se note", () => {
  assert.throws(
    () => correr("elegir-pestanias.js", {
      entrada: items({ error: { message: 'The credential "Google Sheets · B" needs to be reconnected.' } }),
      nodos: { "Una por planilla": unaPorPlanilla().slice(0, 1) },
    }),
    /needs to be reconnected/,
  );
});

const revisar = (titulos) =>
  correr("revisar.js", {
    entrada: items(...titulos),
    nodos: { "Elegir las pestañas": elegir(), "Datos de la configuración": items({ empresa: "Ferretería Norte" }) },
  })[0].json;

prueba("avisa solo lo que seguro está mal", () => {
  const r = revisar([
    { valueRanges: [{ values: [["Proveedor", "Monto", "Vencimiento"]] }] },
    { valueRanges: [{ values: [["Nombre", "Edad"]] }, {}] },
    { error: { message: "403" } },
  ]);
  assert.equal(r.revisadas, 3);
  assert.equal(r.cantidad, 3);
  assert.equal(r.asunto, "3 problemas en las planillas de tus automatizaciones");
  assert.match(r.texto, /• «Ventas»: En Planilla de ventas de «Resumen diario del negocio» no encontramos ninguna de las columnas que esperamos \(Fecha, Cliente, Monto\)/);
  assert.match(r.texto, /• «Ventas»: La pestaña del link de Planilla de gastos de «Vencimientos a proveedores» ya no existe/);
  assert.match(r.texto, /• Una planilla: No tenemos permiso para abrirla: .* La usa: Planilla de ventas de «Resumen diario del negocio»\./);
  assert.doesNotMatch(r.texto, /Gastos/, "la de gastos está bien");
});

prueba("una pestaña vacía o con títulos parecidos no es un problema", () => {
  const r = revisar([
    { valueRanges: [{ values: [["proveedor ", "MONTO"]] }] },
    { valueRanges: [{}, { values: [["Fecha", "Total"]] }] },
    { error: { message: "403" } },
  ]);
  assert.equal(r.cantidad, 2, "solo la pestaña que falta y la que no abre");
});

prueba("armar el detalle", () => {
  const detalle = (revisada) =>
    correr("armar-detalle.js", { nodos: revisada ? { Revisar: items(revisada) } : {} })[0].json.detalle;
  assert.equal(detalle({ revisadas: 3, cantidad: 2 }), "Revisamos 3 planillas: 2 problemas. Aviso enviado.");
  assert.equal(detalle({ revisadas: 1, cantidad: 0 }), "Revisamos 1 planilla: todas se abren bien y tienen lo que esperamos.");
  assert.match(detalle(null), /^Ninguna automatización funcionando usa planillas/);
});

terminar();
