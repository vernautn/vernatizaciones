// Genera n8n/templates/facturas-a-planilla.json (la plantilla que usa la web).
// El código de los nodos Code vive en los .js de esta carpeta: se edita ahí,
// se prueba con probar.mjs y se regenera la plantilla con:
//   node n8n/fuentes/facturas-a-planilla/generar.mjs
//
// Recorrido: cada 10 minutos busca en Gmail mails con PDF → descarta los ya
// procesados → (una vez) elige la pestaña de la planilla y asegura las
// carpetas en Drive → por cada PDF: Gemini lo lee → se guarda en Drive → se
// carga la fila → se anota en el Historial. Lo que falla en una factura no
// frena a las demás: se anota como error y el mail queda procesado.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const codigo = (archivo) => readFileSync(join(aqui, archivo), "utf8").trim();
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "facturas-a-planilla.json");

// Gemini (API generateContent). Cambiar de modelo es cambiar esta línea.
const MODELO_IA = "gemini-3.1-flash-lite";

let n = 0;
let y = 0;
const nodo = (name, type, typeVersion, x, parameters, extra = {}) => ({
  id: `7c4e2a91-3b5d-4f6e-8a1c-${String(++n).padStart(12, "0")}`,
  name,
  type,
  typeVersion,
  position: [x, extra.y ?? y],
  parameters,
  ...Object.fromEntries(Object.entries(extra).filter(([k]) => k !== "y")),
});
const codigoNodo = (name, x, archivo, porItem = false, extra = {}) =>
  nodo(name, "n8n-nodes-base.code", 2, x, { ...(porItem ? { mode: "runOnceForEachItem" } : {}), jsCode: codigo(archivo) }, extra);
const si = (name, x, condicion, extra = {}) =>
  nodo(name, "n8n-nodes-base.if", 2.2, x, {
    conditions: {
      options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
      conditions: [
        {
          id: `3f1d8b62-9c4a-4e7d-b5a0-${String(n + 1).padStart(12, "0")}`,
          leftValue: condicion,
          rightValue: "",
          operator: { type: "boolean", operation: "true", singleValue: true },
        },
      ],
      combinator: "and",
    },
    options: {},
  }, extra);

const reintentar = { retryOnFail: true, maxTries: 3, waitBetweenTries: 5000 };
const deAUno = (ms) => ({ batching: { batch: { batchSize: 1, batchInterval: ms } } });
const config = (campo) => `$('Datos de la configuración').first().json.${campo}`;
const cred = {
  gmail: { gmailOAuth2: { id: "%%google.credencialGmail%%", name: "Gmail" } },
  sheets: { googleSheetsOAuth2Api: { id: "%%google.credencialSheets%%", name: "Google Sheets" } },
  drive: { googleDriveOAuth2Api: { id: "%%google.credencialDrive%%", name: "Google Drive" } },
  ia: { httpHeaderAuth: { id: "%%motor.credencialIA%%", name: "IA" } },
};
const google = (tipo, metodo, url, extra = {}) => ({
  method: metodo,
  url,
  authentication: "predefinedCredentialType",
  nodeCredentialType: { gmail: "gmailOAuth2", sheets: "googleSheetsOAuth2Api", drive: "googleDriveOAuth2Api" }[tipo],
  ...extra,
  options: extra.options ?? {},
});
const consulta = (pares) => ({
  sendQuery: true,
  queryParameters: { parameters: Object.entries(pares).map(([name, value]) => ({ name, value })) },
});
const cuerpoJson = (expresion) => ({ sendBody: true, specifyBody: "json", jsonBody: expresion });
const alWeb = (url, campos) => ({
  method: "POST",
  url,
  sendHeaders: true,
  headerParameters: { parameters: [{ name: "x-vz-secreto", value: "%%motor.callbackSecreto%%" }] },
  sendBody: true,
  bodyParameters: { parameters: Object.entries(campos).map(([name, value]) => ({ name, value })) },
  options: {},
});

// --- Disparadores y configuración ---
const nodos = [
  nodo("Cada 10 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 10 }] },
  }, { y: 0 }),
  nodo("Ejecutar ahora", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    responseMode: "onReceived",
    options: {},
  }, { y: 200, webhookId: "%%automatizacion.id%%" }),
  nodo("Datos de la configuración", "n8n-nodes-base.set", 3.4, 240, {
    assignments: {
      assignments: [
        ["automatizacionId", "%%automatizacion.id%%", "string"],
        ["desde", "%%automatizacion.desde%%", "number"],
        ["etiqueta", "%%config.etiquetaGmail%%", "string"],
        ["remitentes", "%%config.remitentes.lista%%", "string"],
        ["planilla", "%%config.planillaGastos.id%%", "string"],
        ["gid", "%%config.planillaGastos.gid%%", "string"],
      ].map(([name, value, type], i) => ({
        id: `9b2f6d14-7e3a-4c8b-a1d5-${String(i + 1).padStart(12, "0")}`,
        name,
        value,
        type,
      })),
    },
    options: {},
  }, { y: 100 }),
];
y = 100;

// --- Buscar mails nuevos ---
nodos.push(
  codigoNodo("Armar la búsqueda", 480, "armar-busqueda.js"),
  nodo("Buscar facturas en Gmail", "n8n-nodes-base.httpRequest", 4.2, 720,
    google("gmail", "GET", "https://gmail.googleapis.com/gmail/v1/users/me/messages", {
      ...consulta({ q: "={{ $json.q }}", maxResults: "100" }),
    }), { ...reintentar, credentials: cred.gmail }),
  codigoNodo("Mails encontrados", 960, "mails-encontrados.js"),
  nodo("Filtrar las ya cargadas", "n8n-nodes-base.httpRequest", 4.2, 1200,
    alWeb("%%motor.facturasNuevasUrl%%", { automatizacion_id: "%%automatizacion.id%%", mensajes: "={{ $json.ids }}" }),
    reintentar),
  codigoNodo("¿Hay facturas nuevas?", 1440, "hay-nuevas.js"),
);

// --- Una vez por vuelta: la planilla y las carpetas ---
y = 400;
nodos.push(
  nodo("Leer la planilla de gastos", "n8n-nodes-base.httpRequest", 4.2, 0,
    google("sheets", "GET", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} }}`, {
      ...consulta({ fields: "sheets.properties(sheetId,title)" }),
    }), { ...reintentar, credentials: cred.sheets }),
  codigoNodo("Elegir la pestaña", 240, "elegir-pestania.js"),
  nodo("Leer los encabezados", "n8n-nodes-base.httpRequest", 4.2, 480,
    google("sheets", "GET",
      `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values/' + encodeURIComponent($json.hoja + '!1:1') }}`),
    { ...reintentar, credentials: cred.sheets }),
  nodo("Buscar las carpetas en Drive", "n8n-nodes-base.httpRequest", 4.2, 720,
    google("drive", "GET", "https://www.googleapis.com/drive/v3/files", {
      ...consulta({
        q: "={{ $('¿Hay facturas nuevas?').first().json.consultaCarpetas }}",
        fields: "files(id,name,appProperties)",
        spaces: "drive",
        pageSize: "100",
      }),
    }), { ...reintentar, credentials: cred.drive }),
  codigoNodo("Carpetas", 960, "carpetas.js"),
  si("¿Falta la carpeta Facturas?", 1200, "={{ $json.faltaRaiz }}"),
  nodo("Crear la carpeta Facturas", "n8n-nodes-base.httpRequest", 4.2, 1440,
    google("drive", "POST", "https://www.googleapis.com/drive/v3/files", {
      ...consulta({ fields: "id" }),
      ...cuerpoJson("={{ JSON.stringify($json.nuevaRaiz) }}"),
    }), { ...reintentar, credentials: cred.drive, y: 300 }),
  codigoNodo("Carpeta Facturas lista", 1680, "carpeta-raiz-lista.js"),
  si("¿Falta la carpeta del mes?", 1920, "={{ $json.faltaMes }}"),
  nodo("Crear la carpeta del mes", "n8n-nodes-base.httpRequest", 4.2, 2160,
    google("drive", "POST", "https://www.googleapis.com/drive/v3/files", {
      ...consulta({ fields: "id" }),
      ...cuerpoJson("={{ JSON.stringify($json.nuevaDelMes) }}"),
    }), { ...reintentar, credentials: cred.drive, y: 300 }),
  codigoNodo("Carpetas listas", 2400, "carpetas-listas.js"),
);

// --- Por cada mail y cada PDF ---
y = 700;
nodos.push(
  nodo("Leer el mail", "n8n-nodes-base.httpRequest", 4.2, 0,
    google("gmail", "GET", "={{ 'https://gmail.googleapis.com/gmail/v1/users/me/messages/' + $json.mensajeId }}", {
      ...consulta({ format: "full" }),
    }), { ...reintentar, credentials: cred.gmail }),
  codigoNodo("Adjuntos PDF", 240, "adjuntos-pdf.js"),
  nodo("Bajar el PDF", "n8n-nodes-base.httpRequest", 4.2, 480,
    google("gmail", "GET",
      "={{ 'https://gmail.googleapis.com/gmail/v1/users/me/messages/' + $json.mensajeId + '/attachments/' + $json.adjuntoId }}"),
    { ...reintentar, credentials: cred.gmail }),
  codigoNodo("Preparar el PDF", 720, "preparar-pdf.js", true),
  nodo("Leer la factura con IA", "n8n-nodes-base.httpRequest", 4.2, 960, {
    method: "POST",
    url: `https://generativelanguage.googleapis.com/v1beta/models/${MODELO_IA}:generateContent`,
    authentication: "genericCredentialType",
    genericAuthType: "httpHeaderAuth",
    ...cuerpoJson("={{ JSON.stringify($json.pedido) }}"),
    options: { timeout: 120000, ...deAUno(2000) },
  }, { ...reintentar, waitBetweenTries: 5000, onError: "continueErrorOutput", credentials: cred.ia }),
  codigoNodo("Datos de la factura", 1200, "datos-factura.js", true),
  si("¿Es una factura?", 1440, "={{ $json.estado === 'ok' }}"),
  codigoNodo("Preparar el archivo", 1680, "preparar-archivo.js", true),
  nodo("Guardar el PDF en Drive", "n8n-nodes-base.googleDrive", 3, 1920, {
    authentication: "oAuth2",
    resource: "file",
    operation: "upload",
    inputDataFieldName: "data",
    name: "",
    driveId: { __rl: true, mode: "list", value: "My Drive" },
    folderId: { __rl: true, mode: "id", value: "={{ $json.mesId }}" },
    options: {},
  }, { ...reintentar, onError: "continueErrorOutput", credentials: cred.drive }),
  codigoNodo("Armar la fila", 2160, "armar-fila.js", true),
  nodo("Cargar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 2400,
    google("sheets", "POST",
      `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values/' + encodeURIComponent($json.hoja + '!A1') + ':append' }}`,
      {
        ...consulta({ valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS" }),
        ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
        options: deAUno(500),
      }),
    { ...reintentar, onError: "continueErrorOutput", credentials: cred.sheets }),
  codigoNodo("Armar el detalle", 2640, "armar-detalle.js", true),
  codigoNodo("Armar el aviso", 2640, "armar-aviso.js", true, { y: 950 }),
  nodo("Registrar en el historial", "n8n-nodes-base.httpRequest", 4.2, 2880,
    alWeb("%%motor.callbackUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      resultado: "={{ $json.resultado }}",
      detalle: "={{ $json.detalle }}",
      mensaje_id: "={{ $json.mensajeId }}",
      n8n_ejecucion_id: "={{ $execution.id }}",
    }),
    reintentar),
);

// --- Conexiones ---
const a = (...destinos) => destinos.map((node) => ({ node, type: "main", index: 0 }));
const salidas = (...ramas) => ({ main: ramas });
const connections = {
  "Cada 10 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
const cadena = [
  "Datos de la configuración", "Armar la búsqueda", "Buscar facturas en Gmail", "Mails encontrados",
  "Filtrar las ya cargadas", "¿Hay facturas nuevas?", "Leer la planilla de gastos", "Elegir la pestaña",
  "Leer los encabezados", "Buscar las carpetas en Drive", "Carpetas", "¿Falta la carpeta Facturas?",
];
cadena.slice(0, -1).forEach((nombre, i) => (connections[nombre] = salidas(a(cadena[i + 1]))));
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Falta la carpeta Facturas?": salidas(a("Crear la carpeta Facturas"), a("Carpeta Facturas lista")),
  "Crear la carpeta Facturas": salidas(a("Carpeta Facturas lista")),
  "Carpeta Facturas lista": salidas(a("¿Falta la carpeta del mes?")),
  "¿Falta la carpeta del mes?": salidas(a("Crear la carpeta del mes"), a("Carpetas listas")),
  "Crear la carpeta del mes": salidas(a("Carpetas listas")),
  "Carpetas listas": salidas(a("Leer el mail")),
  "Leer el mail": salidas(a("Adjuntos PDF")),
  "Adjuntos PDF": salidas(a("Bajar el PDF")),
  "Bajar el PDF": salidas(a("Preparar el PDF")),
  "Preparar el PDF": salidas(a("Leer la factura con IA")),
  // Nodos con «continueErrorOutput»: salida 0 = bien, salida 1 = error.
  "Leer la factura con IA": salidas(a("Datos de la factura"), a("Armar el aviso")),
  "Datos de la factura": salidas(a("¿Es una factura?")),
  "¿Es una factura?": salidas(a("Preparar el archivo"), a("Armar el aviso")),
  "Preparar el archivo": salidas(a("Guardar el PDF en Drive")),
  "Guardar el PDF en Drive": salidas(a("Armar la fila"), a("Armar el aviso")),
  "Armar la fila": salidas(a("Cargar en la planilla")),
  "Cargar en la planilla": salidas(a("Armar el detalle"), a("Armar el aviso")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
  "Armar el aviso": salidas(a("Registrar en el historial")),
});

// Ninguna expresión puede llevar una marca %%…%% (ver lib/n8n/plantillas.ts).
for (const x of nodos) {
  const texto = JSON.stringify(x.parameters);
  if (/"=[^"]*%%/.test(texto)) throw new Error(`Marca dentro de una expresión en «${x.name}»`);
}
for (const nombre of Object.keys(connections)) {
  if (!nodos.some((x) => x.name === nombre)) throw new Error(`Conexión desde un nodo que no existe: ${nombre}`);
}

const plantilla = {
  name: "Facturas recibidas a planilla",
  nodes: nodos,
  connections,
  settings: { executionOrder: "v1", timezone: "America/Argentina/Buenos_Aires" },
};
writeFileSync(destino, JSON.stringify(plantilla, null, 2) + "\n", "utf8");
console.log(`Escrita ${destino}: ${nodos.length} nodos`);
