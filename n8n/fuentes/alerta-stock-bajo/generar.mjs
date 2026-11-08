// Genera n8n/templates/alerta-stock-bajo.json (la plantilla que usa la web).
// El código de los nodos Code vive en los .js de esta carpeta: se edita ahí,
// se prueba con probar.mjs y se regenera la plantilla con:
//   node n8n/fuentes/alerta-stock-bajo/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de stock →
// busca lo que llegó a su mínimo → (si hay) un aviso agrupado por proveedor →
// Historial. Si no hay nada para reponer, no se manda ningún mail.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { a, alWeb, armador, config, consulta, cred, enCadena, google, mail, reintentar, revisar, salidas } from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "alerta-stock-bajo.json");

const { nodo, fila, codigoNodo, si, datos } = armador(aqui, {
  prefijoNodos: "8b4e2f17-5a3c-4d9e-b6f2",
  prefijoCondiciones: "d7a3c1e9-4b6f-4e2a-9d5c",
  prefijoAsignaciones: "3e9b5d28-7c1a-4f6e-8b4d",
});
const planilla = (resto) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")}${resto} }}`;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodo("Ejecutar ahora", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    responseMode: "onReceived",
    options: {},
  }, { y: 200, webhookId: "%%automatizacion.id%%" }),
  datos(240, [
    ["planilla", "%%config.planillaStock.id%%", "string"],
    ["gid", "%%config.planillaStock.gid%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["diasVencimiento", "%%config.diasVencimiento%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  nodo("Leer la planilla de stock", "n8n-nodes-base.httpRequest", 4.2, 480,
    google("sheets", "GET", planilla(""), { ...consulta({ fields: "sheets.properties(sheetId,title)" }) }),
    { ...reintentar, credentials: cred.sheets }),
  codigoNodo("Elegir la pestaña", 720, "elegir-pestania.js"),
  // Los números como número: así se leen sin adivinar formatos.
  nodo("Leer el stock", "n8n-nodes-base.httpRequest", 4.2, 960,
    google("sheets", "GET", planilla(" + '/values/' + encodeURIComponent($json.hoja + '!A1:Z5000')"), {
      ...consulta({ valueRenderOption: "UNFORMATTED_VALUE" }),
    }),
    { ...reintentar, credentials: cred.sheets }),
  codigoNodo("Qué reponer", 1200, "que-reponer.js"),
  si("¿Hay algo para reponer?", 1440, "={{ $json.hayAlgo }}"),
  nodo("Mandar el aviso", "n8n-nodes-base.gmail", 2.1, 1680,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail, y: 0 }),
  codigoNodo("Armar el detalle", 1920, "armar-detalle.js"),
  nodo("Registrar en el historial", "n8n-nodes-base.httpRequest", 4.2, 2160,
    alWeb("%%motor.callbackUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      resultado: "={{ $json.resultado }}",
      detalle: "={{ $json.detalle }}",
      n8n_ejecucion_id: "={{ $execution.id }}",
    }),
    reintentar),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de stock", "Elegir la pestaña", "Leer el stock", "Qué reponer",
  "¿Hay algo para reponer?",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay algo para reponer?": salidas(a("Mandar el aviso"), a("Armar el detalle")),
  "Mandar el aviso": salidas(a("Armar el detalle")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

revisar(nodos, connections);

const plantillaN8n = {
  name: "Alerta de stock bajo",
  nodes: nodos,
  connections,
  settings: { executionOrder: "v1", timezone: "America/Argentina/Buenos_Aires" },
};
writeFileSync(destino, JSON.stringify(plantillaN8n, null, 2) + "\n", "utf8");
console.log(`Escrita ${destino}: ${nodos.length} nodos`);
