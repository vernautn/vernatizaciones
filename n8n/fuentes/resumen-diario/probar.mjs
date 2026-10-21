// Prueba el código de los nodos Code con datos simulados de Google Sheets.
//   node n8n/fuentes/resumen-diario/probar.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const codigo = (archivo) => readFileSync(join(aqui, archivo), "utf8");

function correr(js, entrada, nodos = {}) {
  const $input = { all: () => entrada, first: () => entrada[0] };
  const $ = (nombre) => ({ all: () => nodos[nombre], first: () => nodos[nombre][0] });
  return new Function("$input", "$", js)($input, $);
}

const ZONA = "America/Argentina/Buenos_Aires";
const iso = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(d);
const hoy = iso(new Date());
const dia = (n) => { const d = new Date(hoy + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const serial = (isoFecha) => (Date.parse(isoFecha + "T00:00:00Z") - Date.UTC(1899, 11, 30)) / 86400000;
const dmy = (isoFecha) => isoFecha.split("-").reverse().join("/");

const celda = (v) =>
  typeof v === "number" ? { formattedValue: String(v), effectiveValue: { numberValue: v } }
  : v && typeof v === "object" ? v
  : { formattedValue: v ?? "", effectiveValue: { stringValue: v ?? "" } };
const fechaReal = (isoFecha) => ({ formattedValue: dmy(isoFecha), effectiveValue: { numberValue: serial(isoFecha) } });
const hoja = (id, titulo, filas) => ({
  properties: { sheetId: id, title: titulo },
  data: [{ rowData: filas.map((f) => ({ values: f.map(celda) })) }],
});

// Una sola planilla con tres pestañas, pegada en los tres campos (mismo gid).
const planilla = {
  sheets: [
    hoja(0, "Ventas", [
      ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago"],
      [fechaReal(hoy), "Ana", "Mesa", 120000, "Efectivo"],
      [dmy(hoy), "Juan", "Sillas", "$ 45.500,50", "Transferencia"],   // fecha y monto escritos como texto
      [fechaReal(hoy), "Ferretería López", "Pedido grande", 300000, "Mercado Pago"],
      [fechaReal(dia(-1)), "Rosa", "Lámpara", 400000, "Efectivo"],
      ["", "", "", "", ""],
    ]),
    hoja(1, "Cobros", [
      ["Fecha", "Cliente", "Monto", "Medio de pago"],
      [fechaReal(hoy), "Ana", 120000, "Efectivo"],
      [fechaReal(hoy), "Pérez", "90.000", "Transferencia"],
      [fechaReal(dia(-2)), "Otro", 5000, "Efectivo"],
    ]),
    hoja(2, "Pendientes", [
      ["Fecha", "Detalle", "Vence", "Estado"],
      [fechaReal(dia(-5)), "Pagar luz", fechaReal(dia(-1)), "Pendiente"],
      [fechaReal(dia(-3)), "Entregar pedido a López", fechaReal(dia(1)), ""],
      [fechaReal(dia(-3)), "Llamar al contador", fechaReal(hoy), "en curso"],
      [fechaReal(dia(-9)), "Renovar seguro", fechaReal(dia(-2)), "Hecho"],
      [fechaReal(dia(-1)), "Comprar tornillos", "", "Pendiente"],
    ]),
  ],
};

const config = {
  planillaVentas: "ID1", gidVentas: "0",
  planillaCobros: "ID1", gidCobros: "0",
  planillaPendientes: "ID1", gidPendientes: "0",
  destinatarios: "ana@example.com,juan@example.com",
};

const aLeer = correr(codigo("planillas-a-leer.js"), [{ json: config }]);
console.log("Planillas a leer:", JSON.stringify(aLeer));

const numeros = correr(codigo("calcular.js"), [{ json: planilla }], { "Planillas a leer": aLeer });
console.log("\nNúmeros del día:", JSON.stringify(numeros[0].json, null, 2));

// Respuesta de Gemini (generateContent).
const respuestaIA = {
  candidates: [
    {
      content: {
        role: "model",
        parts: [{ text: "Hoy vendiste **$ 465.500,50** en 3 ventas.\n\nOjo: <b>Pagar luz</b> está vencido." }],
      },
      finishReason: "STOP",
    },
  ],
};
const mail = correr(codigo("armar-mail.js"), [{ json: respuestaIA }], {
  "Calcular los números del día": numeros,
  "Datos de la configuración": [{ json: config }],
});
console.log("\nMail:", JSON.stringify(mail[0].json, null, 2));

// Errores esperados
const probarError = (titulo, fn) => {
  try { fn(); console.log(`\n[${titulo}] NO falló (mal)`); } catch (e) { console.log(`\n[${titulo}] ${e.message}`); }
};
probarError("planilla compartida sin pestañas con nombre", () =>
  correr(codigo("calcular.js"), [{ json: { sheets: [hoja(0, "Hoja 1", [["Fecha", "Monto"]])] } }], { "Planillas a leer": aLeer }));
probarError("falta la columna Monto", () =>
  correr(codigo("calcular.js"), [{ json: { sheets: [hoja(0, "Hoja 1", [["Fecha", "Cliente"], [fechaReal(hoy), "Ana"]])] } }],
    { "Planillas a leer": [{ json: { id: "X", papeles: [{ papel: "ventas", gid: "" }] } }] }));
probarError("Google bloqueó la respuesta", () =>
  correr(codigo("armar-mail.js"), [{ json: { candidates: [{ finishReason: "SAFETY" }] } }], {}));
probarError("Google bloqueó el pedido", () =>
  correr(codigo("armar-mail.js"), [{ json: { promptFeedback: { blockReason: "OTHER" } } }], {}));

// Una planilla compartida con las pestañas sin nombre (Hoja 1, 2, 3): se reconocen por sus columnas.
const sinNombres = {
  sheets: planilla.sheets.map((hoja, i) => ({ ...hoja, properties: { ...hoja.properties, title: `Hoja ${i + 1}` } })),
};
const porColumnas = correr(codigo("calcular.js"), [{ json: sinNombres }], { "Planillas a leer": aLeer });
console.log(
  "\nPestañas sin nombre:",
  porColumnas[0].json.ventas.totalTexto === "$ 465.500,50" &&
    porColumnas[0].json.cobros.totalTexto === "$ 210.000" &&
    porColumnas[0].json.pendientes.sinTerminar === 4
    ? "reconocidas por sus columnas (OK)"
    : "MAL: " + JSON.stringify(porColumnas[0].json),
);

// Solo ventas, en su propia planilla y sin gid: usa la primera pestaña.
const soloVentas = correr(codigo("calcular.js"), [{ json: { sheets: [hoja(5, "Hoja 1", [["fecha", "IMPORTE"], [fechaReal(hoy), 1000]])] } }],
  { "Planillas a leer": [{ json: { id: "Y", papeles: [{ papel: "ventas", gid: "" }] } }] });
console.log("\nSolo ventas:", JSON.stringify(soloVentas[0].json));
