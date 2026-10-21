// Genera n8n/templates/recordatorio-cobros.json (la plantilla que usa la web).
// El código de los nodos Code vive en los .js de esta carpeta: se edita ahí,
// se prueba con probar.mjs y se regenera la plantilla con:
//   node n8n/fuentes/recordatorio-cobros/generar.mjs
//
// Recorrido: todos los días a las 9 lee la planilla de facturas pendientes →
// decide qué recordar → (si hay) un mail a cada cliente → anota en «Último
// recordatorio» lo que salió → (si hay vencidas) un aviso a la empresa →
// Historial. Los IF se vuelven a juntar: cada paso corre una sola vez.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, enCadena, google, mail, reintentar, revisar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "recordatorio-cobros.json");

const { nodo, fila, codigoNodo, si, datos } = armador(aqui, {
  prefijoNodos: "6a1d9e35-2c7b-4e8f-a4b1",
  prefijoCondiciones: "c5e2b874-3d9a-4f1c-8e6b",
  prefijoAsignaciones: "1f7c3a96-8e2d-4b5a-9c3e",
});
const planilla = (resto) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")}${resto} }}`;

const nodos = [
  nodo("Todos los días a las 9", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: 9 }] },
  }, { y: 0 }),
  nodo("Ejecutar ahora", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    responseMode: "onReceived",
    options: {},
  }, { y: 200, webhookId: "%%automatizacion.id%%" }),
  datos(240, [
    ["planilla", "%%config.planillaFacturas.id%%", "string"],
    ["gid", "%%config.planillaFacturas.gid%%", "string"],
    ["diasAntes", "%%config.diasAntes%%", "number"],
    ["diasDespues", "%%config.diasDespues%%", "number"],
    ["texto", "%%config.textoRecordatorio%%", "string"],
    ["textoVencida", "%%config.textoVencida%%", "string"],
    ["emailDuenio", "%%config.emailDuenio%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  nodo("Leer la planilla de facturas", "n8n-nodes-base.httpRequest", 4.2, 480,
    google("sheets", "GET", planilla(""), { ...consulta({ fields: "sheets.properties(sheetId,title)" }) }),
    { ...reintentar, credentials: cred.sheets }),
  codigoNodo("Elegir la pestaña", 720, "elegir-pestania.js"),
  // Fechas como número de serie y montos como número: así se leen sin adivinar formatos.
  nodo("Leer las facturas pendientes", "n8n-nodes-base.httpRequest", 4.2, 960,
    google("sheets", "GET", planilla(" + '/values/' + encodeURIComponent($json.hoja + '!A1:Z2000')"), {
      ...consulta({ valueRenderOption: "UNFORMATTED_VALUE", dateTimeRenderOption: "SERIAL_NUMBER" }),
    }),
    { ...reintentar, credentials: cred.sheets }),
  codigoNodo("Qué recordar", 1200, "que-recordar.js"),
  si("¿Hay recordatorios para mandar?", 1440, "={{ $json.recordatorios.length > 0 }}"),
  codigoNodo("Un mail por recordatorio", 1680, "un-mail-por-recordatorio.js", false, { y: 0 }),
  nodo("Mandar los recordatorios", "n8n-nodes-base.gmail", 2.1, 1920,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}", { senderName: `={{ ${config("empresa")} }}` }),
    // Si falla uno, siguen los demás (y ese no se anota: se reintenta mañana).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 0 }),
  codigoNodo("Resultado de los envíos", 2160, "resultado-envios.js", false, { y: 0 }),
  codigoNodo("Anotar y avisar", 2400, "anotar-y-avisar.js"),
  si("¿Hay que anotar?", 2640, "={{ $json.hayQueAnotar }}"),
  nodo("Anotar los recordatorios", "n8n-nodes-base.httpRequest", 4.2, 2880,
    google("sheets", "POST", planilla(" + '/values:batchUpdate'"), { ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}") }),
    { ...reintentar, credentials: cred.sheets, y: 0 }),
  si("¿Hay facturas impagas?", 3120, "={{ $('Anotar y avisar').first().json.impagas > 0 }}"),
  nodo("Avisarte de las impagas", "n8n-nodes-base.gmail", 2.1, 3360,
    mail(`={{ ${config("emailDuenio")} }}`, "={{ $('Anotar y avisar').first().json.avisoAsunto }}",
      "={{ $('Anotar y avisar').first().json.avisoTexto }}"),
    { ...reintentar, credentials: cred.gmail, y: 0 }),
  codigoNodo("Armar el detalle", 3600, "armar-detalle.js"),
  nodo("Registrar en el historial", "n8n-nodes-base.httpRequest", 4.2, 3840,
    alWeb("%%motor.callbackUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      resultado: "={{ $json.resultado }}",
      detalle: "={{ $json.detalle }}",
      n8n_ejecucion_id: "={{ $execution.id }}",
    }),
    reintentar),
);

const connections = {
  "Todos los días a las 9": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de facturas", "Elegir la pestaña",
  "Leer las facturas pendientes", "Qué recordar", "¿Hay recordatorios para mandar?",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay recordatorios para mandar?": salidas(a("Un mail por recordatorio"), a("Anotar y avisar")),
  "Un mail por recordatorio": salidas(a("Mandar los recordatorios")),
  "Mandar los recordatorios": salidas(a("Resultado de los envíos")),
  "Resultado de los envíos": salidas(a("Anotar y avisar")),
  "Anotar y avisar": salidas(a("¿Hay que anotar?")),
  "¿Hay que anotar?": salidas(a("Anotar los recordatorios"), a("¿Hay facturas impagas?")),
  "Anotar los recordatorios": salidas(a("¿Hay facturas impagas?")),
  "¿Hay facturas impagas?": salidas(a("Avisarte de las impagas"), a("Armar el detalle")),
  "Avisarte de las impagas": salidas(a("Armar el detalle")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

revisar(nodos, connections);

const plantillaN8n = {
  name: "Recordatorio de cobros",
  nodes: nodos,
  connections,
  settings: { executionOrder: "v1", timezone: "America/Argentina/Buenos_Aires" },
};
writeFileSync(destino, JSON.stringify(plantillaN8n, null, 2) + "\n", "utf8");
console.log(`Escrita ${destino}: ${nodos.length} nodos`);
