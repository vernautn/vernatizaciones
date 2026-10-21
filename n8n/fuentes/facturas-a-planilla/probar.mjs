// Prueba el código de los nodos Code con datos simulados de Gmail, Gemini y Sheets.
//   node n8n/fuentes/facturas-a-planilla/probar.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const aqui = dirname(fileURLToPath(import.meta.url));
const codigo = (archivo) => readFileSync(join(aqui, archivo), "utf8");

/**
 * Corre el cuerpo de un nodo Code como lo haría n8n. nodos: salidas de otros
 * nodos por nombre (lista de items). porItem: modo «una vez por item».
 */
function correr(archivo, { entrada = [], nodos = {}, porItem = false, previo = "" } = {}) {
  const ref = (nombre, i = 0) => {
    const items = nodos[nombre];
    return {
      get isExecuted() {
        return Array.isArray(items);
      },
      first: () => items[0],
      all: () => items,
      itemMatching: (j) => items[j] ?? items[0],
      item: items?.[i] ?? items?.[0],
    };
  };
  const $input = { all: () => entrada, first: () => entrada[0] };
  const fn = new Function("$input", "$", "$json", "$itemIndex", "$prevNode", codigo(archivo));
  if (!porItem) return fn($input, (n) => ref(n), undefined, 0, { name: previo });
  return entrada.map((item, i) => fn({ ...$input, item }, (n) => ref(n, i), item.json, i, { name: previo }));
}
const items = (...jsons) => jsons.map((json) => ({ json }));
let pruebas = 0;
const prueba = (nombre, fn) => {
  fn();
  pruebas++;
  console.log(`OK  ${nombre}`);
};
const config = { automatizacionId: "auto-1", desde: 1792500000, etiqueta: "", remitentes: "", planilla: "P1", gid: "" };

// --- Búsqueda ---
prueba("búsqueda con etiqueta y remitentes", () => {
  const [{ json }] = correr("armar-busqueda.js", {
    entrada: items({ ...config, etiqueta: "Facturas Proveedores/2026", remitentes: "a@x.com,b@y.com" }),
  });
  assert.equal(json.q, "has:attachment filename:pdf after:1792500000 (label:facturas-proveedores-2026 OR from:(a@x.com OR b@y.com))");
});
prueba("búsqueda sin filtros avisa qué falta", () => {
  assert.throws(() => correr("armar-busqueda.js", { entrada: items(config) }), /^Error: vz: Falta la etiqueta/);
});
prueba("sin mails termina", () => {
  assert.deepEqual(correr("mails-encontrados.js", { entrada: items({ resultSizeEstimate: 0 }) }), []);
  assert.deepEqual(correr("mails-encontrados.js", { entrada: items({ messages: [{ id: "m2" }, { id: "m1" }] }) }), items({ ids: "m2,m1" }));
});
prueba("nuevas: de la más vieja a la más nueva, hasta 10", () => {
  const ids = Array.from({ length: 12 }, (_, i) => `m${12 - i}`); // Gmail: más nuevas primero
  const [{ json }] = correr("hay-nuevas.js", {
    entrada: items({ nuevas: ids }),
    nodos: { "Datos de la configuración": items(config) },
  });
  assert.deepEqual(json.mensajes, ["m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8", "m9", "m10"]);
  assert.match(json.mes, /^\d{4}-\d{2}$/);
  assert.match(json.consultaCarpetas, /value='auto-1'/);
  assert.deepEqual(correr("hay-nuevas.js", { entrada: items({ nuevas: [] }), nodos: { "Datos de la configuración": items(config) } }), []);
});

// --- Planilla y carpetas ---
const hojas = { sheets: [{ properties: { sheetId: 0, title: "Resumen" } }, { properties: { sheetId: 77, title: "Gastos de Octubre" } }, { properties: { sheetId: 5, title: "Juan's" } }] };
prueba("pestaña por gid, por nombre o la primera", () => {
  const elegir = (gid, datos = hojas) =>
    correr("elegir-pestania.js", { entrada: items(datos), nodos: { "Datos de la configuración": items({ ...config, gid }) } })[0].json.hoja;
  assert.equal(elegir("5"), "'Juan''s'");
  assert.equal(elegir(""), "'Gastos de Octubre'");
  assert.equal(elegir("", { sheets: [{ properties: { sheetId: 0, title: "Hoja 1" } }] }), "'Hoja 1'");
  assert.throws(() => elegir("", { sheets: [] }), /vz: La planilla de gastos no tiene/);
});
const nuevas = items({ mensajes: ["m1", "m2"], mes: "2026-10", consultaCarpetas: "..." });
prueba("carpetas: encuentra la raíz y la del mes", () => {
  const archivos = {
    files: [
      { id: "R", appProperties: { vz: "auto-1", vz_tipo: "raiz" } },
      { id: "M9", appProperties: { vz: "auto-1", vz_tipo: "mes", vz_mes: "2026-09" } },
      { id: "M10", appProperties: { vz: "auto-1", vz_tipo: "mes", vz_mes: "2026-10" } },
    ],
  };
  const nodos = { "¿Hay facturas nuevas?": nuevas, "Datos de la configuración": items(config) };
  const [{ json }] = correr("carpetas.js", { entrada: items(archivos), nodos });
  assert.deepEqual([json.raizId, json.mesId, json.faltaRaiz], ["R", "M10", false]);
  const [{ json: vacio }] = correr("carpetas.js", { entrada: items({ files: [] }), nodos });
  assert.deepEqual([vacio.raizId, vacio.mesId, vacio.faltaRaiz], ["", "", true]);
  assert.equal(vacio.nuevaRaiz.name, "Facturas recibidas");
});
prueba("carpeta raíz recién creada: falta la del mes", () => {
  const nodos = {
    Carpetas: items({ raizId: "", mesId: "", faltaRaiz: true }),
    "Crear la carpeta Facturas": items({ id: "R-NUEVA" }),
    "¿Hay facturas nuevas?": nuevas,
    "Datos de la configuración": items(config),
  };
  const [{ json }] = correr("carpeta-raiz-lista.js", { nodos });
  assert.deepEqual([json.raizId, json.faltaMes, json.nuevaDelMes.parents[0], json.nuevaDelMes.name], ["R-NUEVA", true, "R-NUEVA", "2026-10"]);
  const [{ json: yaEstaba }] = correr("carpeta-raiz-lista.js", {
    nodos: { ...nodos, Carpetas: items({ raizId: "R", mesId: "M10", faltaRaiz: false }), "Crear la carpeta Facturas": undefined },
  });
  assert.deepEqual([yaEstaba.raizId, yaEstaba.mesId, yaEstaba.faltaMes], ["R", "M10", false]);
});
prueba("carpetas listas: un item por mail", () => {
  const salida = correr("carpetas-listas.js", {
    nodos: {
      "Crear la carpeta del mes": items({ id: "M-NUEVA" }),
      "¿Hay facturas nuevas?": nuevas,
      "Elegir la pestaña": items({ hoja: "'Gastos'" }),
      "Leer los encabezados": items({ range: "Gastos!A1:Z1" }), // planilla vacía: sin values
    },
  });
  assert.deepEqual(salida.map((x) => x.json), [
    { mensajeId: "m1", mesId: "M-NUEVA", hoja: "'Gastos'", encabezados: [] },
    { mensajeId: "m2", mesId: "M-NUEVA", hoja: "'Gastos'", encabezados: [] },
  ]);
});

// --- Mail y PDF ---
prueba("adjuntos: encuentra los PDF anidados", () => {
  const mail = {
    id: "m1",
    payload: {
      mimeType: "multipart/mixed",
      headers: [{ name: "Subject", value: "Factura B 0003-00012345" }, { name: "From", value: "Los Andes <facturacion@losandes.com.ar>" }],
      parts: [
        { mimeType: "multipart/alternative", parts: [{ mimeType: "text/plain", body: { data: "eA" } }] },
        { mimeType: "application/pdf", filename: "factura.pdf", body: { attachmentId: "A1", size: 1000 } },
        { mimeType: "application/octet-stream", filename: "remito.PDF", body: { attachmentId: "A2" } },
        { mimeType: "image/png", filename: "logo.png", body: { attachmentId: "A3" } },
      ],
    },
  };
  const salida = correr("adjuntos-pdf.js", {
    entrada: items(mail, { id: "m2", payload: { mimeType: "text/plain", headers: [] } }),
    nodos: { "Carpetas listas": items({ mensajeId: "m1", mesId: "M", hoja: "'G'", encabezados: [] }, { mensajeId: "m2" }) },
  });
  assert.deepEqual(salida.map((x) => [x.json.archivo, x.json.adjuntoId, x.json.asunto, x.pairedItem.item]), [
    ["factura.pdf", "A1", "Factura B 0003-00012345", 0],
    ["remito.PDF", "A2", "Factura B 0003-00012345", 0],
  ]);
});
const contextoPdf = { mensajeId: "m1", mesId: "M", hoja: "'Gastos'", encabezados: [], asunto: "Factura B", de: "x", archivo: "factura.pdf", adjuntoId: "A1" };
prueba("PDF: de base64 url a base64 común y pedido a Gemini", () => {
  const [{ json }] = correr("preparar-pdf.js", {
    porItem: true,
    entrada: items({ size: 7, data: "-_-_LQ" }), // en base64 url, sin relleno
    nodos: { "Adjuntos PDF": items(contextoPdf) },
  });
  assert.equal(json.pdf, "+/+/LQ==");
  assert.deepEqual([...Buffer.from(json.pdf, "base64")], [0xfb, 0xff, 0xbf, 0x2d]);
  assert.equal(json.pedido.contents[0].parts[0].inline_data.data, json.pdf);
  assert.equal(json.pedido.generationConfig.responseMimeType, "application/json");
  assert.ok(JSON.stringify(json.pedido).length < 10_000);
});

// --- Lo que leyó la IA ---
const gemini = (obj) => ({ candidates: [{ content: { parts: [{ text: typeof obj === "string" ? obj : JSON.stringify(obj) }] }, finishReason: "STOP" }] });
const leer = (respuesta) =>
  correr("datos-factura.js", {
    porItem: true,
    entrada: items(respuesta),
    nodos: { "Preparar el PDF": items({ ...contextoPdf, pdf: "UERG", pedido: { grande: true } }) },
  })[0].json;
prueba("IA: factura completa", () => {
  const f = leer(gemini({ esComprobante: true, proveedor: " Distribuidora Los Andes SRL ", cuit: "30-71234567-8", tipo: "Factura B", numero: "0003-00012345", fecha: "2026-10-14", vencimiento: "2026-10-29", total: 184250, moneda: "ars" }));
  assert.equal(f.estado, "ok");
  assert.equal(f.pedido, undefined);
  assert.equal(f.pdf, "UERG");
  assert.deepEqual(f.factura, { proveedor: "Distribuidora Los Andes SRL", cuit: "30712345678", comprobante: "Factura B 0003-00012345", fecha: "2026-10-14", vencimiento: "2026-10-29", monto: 184250, moneda: "ARS" });
});
prueba("IA: nota de crédito resta y fechas raras se descartan", () => {
  const f = leer(gemini({ esComprobante: true, proveedor: "X SA", tipo: "Nota de Crédito A", total: 1500.5, fecha: "14/10/2026", vencimiento: null, moneda: null }));
  assert.deepEqual([f.estado, f.factura.monto, f.factura.fecha, f.factura.vencimiento, f.factura.moneda], ["ok", -1500.5, "", "", "ARS"]);
});
prueba("IA: no es una factura, o no se pudo leer", () => {
  assert.equal(leer(gemini({ esComprobante: false, proveedor: null, total: null })).estado, "saltear");
  assert.equal(leer(gemini({ esComprobante: true, proveedor: "X", total: null })).estado, "ilegible");
  assert.equal(leer(gemini({ esComprobante: true, proveedor: "", total: 10 })).estado, "ilegible");
  assert.equal(leer(gemini("esto no es JSON")).estado, "ilegible");
  assert.equal(leer({ promptFeedback: { blockReason: "OTHER" } }).estado, "ilegible");
});

// --- Drive, planilla e Historial ---
const factura = { proveedor: "Los Andes: SRL/Norte", cuit: "30712345678", comprobante: "Factura B 0003-00012345", fecha: "2026-10-14", vencimiento: "2026-10-29", monto: 184250, moneda: "ARS" };
const datosFactura = { ...contextoPdf, pdf: "UERG", estado: "ok", factura };
prueba("archivo: binario con un nombre que se entiende", () => {
  const [salida] = correr("preparar-archivo.js", { porItem: true, entrada: items(datosFactura) });
  assert.equal(salida.binary.data.fileName, "2026-10-14 Los Andes SRL Norte Factura B 0003-00012345.pdf");
  assert.equal(salida.binary.data.data, "UERG");
  assert.equal(salida.json.pdf, undefined);
});
prueba("fila: planilla vacía lleva los títulos solo en la primera", () => {
  const salida = correr("armar-fila.js", {
    porItem: true,
    entrada: items({ id: "F1" }, { id: "F2" }),
    nodos: { "Datos de la factura": items(datosFactura, { ...datosFactura, mensajeId: "m2" }) },
  });
  const [primera, segunda] = salida.map((x) => x.json.cuerpo.values);
  assert.equal(primera.length, 2);
  assert.deepEqual(primera[0], ["Fecha de carga", "Proveedor", "CUIT", "Comprobante", "Fecha", "Vencimiento", "Monto", "PDF"]);
  assert.deepEqual(primera[1].slice(1), ["Los Andes: SRL/Norte", "30712345678", "Factura B 0003-00012345", "2026-10-14", "2026-10-29", 184250, "https://drive.google.com/file/d/F1/view"]);
  assert.equal(segunda.length, 1);
  assert.equal(salida[0].json.pdf, undefined);
});
prueba("fila: sigue el orden de las columnas de la planilla", () => {
  const [{ json }] = correr("armar-fila.js", {
    porItem: true,
    entrada: items({ id: "F1" }),
    nodos: { "Datos de la factura": items({ ...datosFactura, encabezados: ["Importe", "Razón social", "Notas", "Nro", "Vence", "Archivo"] }) },
  });
  assert.deepEqual(json.cuerpo.values, [[184250, "Los Andes: SRL/Norte", "", "Factura B 0003-00012345", "2026-10-29", "https://drive.google.com/file/d/F1/view"]]);
});
prueba("fila: un texto que parece fórmula queda como texto", () => {
  const [{ json }] = correr("armar-fila.js", {
    porItem: true,
    entrada: items({ id: "F1" }),
    nodos: { "Datos de la factura": items({ ...datosFactura, encabezados: ["Proveedor", "Monto"], factura: { ...factura, proveedor: "=HYPERLINK(\"x\")", monto: -10 } }) },
  });
  assert.deepEqual(json.cuerpo.values, [["'=HYPERLINK(\"x\")", -10]]);
});
prueba("fila: títulos desconocidos usan el orden de la planilla modelo", () => {
  const [{ json }] = correr("armar-fila.js", {
    porItem: true,
    entrada: items({ id: "F1" }),
    nodos: { "Datos de la factura": items({ ...datosFactura, encabezados: ["A", "B", "Proveedor"] }) },
  });
  assert.equal(json.cuerpo.values[0].length, 8);
});
prueba("detalle para el Historial", () => {
  const [{ json }] = correr("armar-detalle.js", { porItem: true, entrada: items({}), nodos: { "Armar la fila": items(datosFactura) } });
  assert.deepEqual(json, { mensajeId: "m1", resultado: "ok", detalle: "Factura de Los Andes: SRL/Norte por $ 184.250,00 cargada en tu planilla y guardada en Drive." });
  const [{ json: usd }] = correr("armar-detalle.js", { porItem: true, entrada: items({}), nodos: { "Armar la fila": items({ ...datosFactura, factura: { ...factura, monto: -99.5, moneda: "USD" } }) } });
  assert.match(usd.detalle, /por USD -99,50 /);
});
prueba("avisos según dónde falló", () => {
  const aviso = (previo, json = {}) =>
    correr("armar-aviso.js", {
      porItem: true,
      previo,
      entrada: items(json),
      nodos: { "Preparar el PDF": items({ ...contextoPdf, mensajeId: "m-ia" }), "Datos de la factura": items(datosFactura) },
    })[0].json;
  assert.deepEqual(aviso("¿Es una factura?", { estado: "saltear" }), { mensajeId: "m1", resultado: "ok", detalle: "Salteamos «factura.pdf» del mail «Factura B»: no parece una factura." });
  assert.equal(aviso("¿Es una factura?", { estado: "ilegible" }).resultado, "error");
  const ia = aviso("Leer la factura con IA", { error: { message: "503" } });
  assert.deepEqual([ia.mensajeId, ia.resultado], ["m-ia", "error"]);
  assert.match(aviso("Guardar el PDF en Drive").detalle, /^No pudimos guardar en tu Drive/);
  assert.match(aviso("Cargar en la planilla").detalle, /^No pudimos cargar en tu planilla/);
});

console.log(`\nTodo bien: ${pruebas} pruebas.`);
