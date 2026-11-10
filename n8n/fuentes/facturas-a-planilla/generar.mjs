// Genera n8n/templates/facturas-a-planilla.json (la plantilla que usa la web).
// El código de los nodos Code vive en los .js de esta carpeta: se edita ahí,
// se prueba con probar.mjs y se regenera la plantilla con:
//   node n8n/fuentes/facturas-a-planilla/generar.mjs
//
// Recorrido: cada 10 minutos busca en Gmail mails con PDF → descarta los ya
// procesados → (una vez) elige la pestaña de la planilla y asegura las
// carpetas en Drive → por cada PDF: Gemini lo lee (con la categoría del gasto
// y, si cargás precios, sus productos) → las que ya estaban se saltean → se
// guarda en Drive → se carga la fila (y los productos en la planilla de
// precios) → se anota en el Historial. Lo que falla en una factura no
// frena a las demás: se anota como error y el mail queda procesado.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, deAUno, enCadena, google, reintentar, revisar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "facturas-a-planilla.json");

// Gemini (API generateContent). Cambiar de modelo es cambiar esta línea.
const MODELO_IA = "gemini-3.1-flash-lite";

const { nodo, fila, codigoNodo, si, datos } = armador(aqui, {
  prefijoNodos: "7c4e2a91-3b5d-4f6e-8a1c",
  prefijoCondiciones: "3f1d8b62-9c4a-4e7d-b5a0",
  prefijoAsignaciones: "9b2f6d14-7e3a-4c8b-a1d5",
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
  datos(240, [
    ["automatizacionId", "%%automatizacion.id%%", "string"],
    ["desde", "%%automatizacion.desde%%", "number"],
    ["etiqueta", "%%config.etiquetaGmail%%", "string"],
    ["remitentes", "%%config.remitentes.lista%%", "string"],
    ["planilla", "%%config.planillaGastos.id%%", "string"],
    ["gid", "%%config.planillaGastos.gid%%", "string"],
    ["categorias", "%%config.categorias%%", "string"],
    ["precios", "%%config.planillaPrecios.id%%", "string"],
    ["preciosGid", "%%config.planillaPrecios.gid%%", "string"],
  ], { y: 100 }),
];
fila(100);

// --- Buscar mails nuevos ---
nodos.push(
  codigoNodo("Armar la búsqueda", 480, "armar-busqueda.js"),
  nodo("Buscar facturas en Gmail", "n8n-nodes-base.httpRequest", 4.2, 720,
    google("gmail", "GET", "https://gmail.googleapis.com/gmail/v1/users/me/messages", {
      ...consulta({ q: "={{ $json.q }}", maxResults: "100" }),
    }), { ...reintentar, credentials: cred.gmail }),
  codigoNodo("Mails encontrados", 960, "mails-encontrados.js"),
  nodo("Filtrar las ya cargadas", "n8n-nodes-base.httpRequest", 4.2, 1200,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    reintentar),
  codigoNodo("¿Hay facturas nuevas?", 1440, "hay-nuevas.js"),
);

// --- Una vez por vuelta: la planilla (lo ya cargado), la de precios y las carpetas ---
const urlPlanilla = (id, resto) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config(id)}${resto} }}`;
fila(400);
nodos.push(
  nodo("Leer la planilla de gastos", "n8n-nodes-base.httpRequest", 4.2, 0,
    google("sheets", "GET", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} }}`, {
      ...consulta({ fields: "sheets.properties(sheetId,title)" }),
    }), { ...reintentar, credentials: cred.sheets }),
  codigoNodo("Elegir la pestaña", 240, "elegir-pestania.js"),
  // Toda la planilla (para no cargar dos veces la misma factura), con los montos como número.
  nodo("Leer las facturas cargadas", "n8n-nodes-base.httpRequest", 4.2, 480,
    google("sheets", "GET", urlPlanilla("planilla", " + '/values/' + encodeURIComponent($json.hoja + '!A1:Z5000')"), {
      ...consulta({ valueRenderOption: "UNFORMATTED_VALUE", dateTimeRenderOption: "FORMATTED_STRING" }),
    }),
    { ...reintentar, credentials: cred.sheets }),
  codigoNodo("Columnas de la planilla", 720, "columnas-planilla.js"),
  si("¿Falta la columna Categoría?", 960, "={{ $json.agregarCategoria !== '' }}"),
  nodo("Agregar la columna Categoría", "n8n-nodes-base.httpRequest", 4.2, 1200,
    google("sheets", "PUT", urlPlanilla("planilla", " + '/values/' + encodeURIComponent($json.agregarCategoria)"), {
      ...consulta({ valueInputOption: "RAW" }),
      ...cuerpoJson('={{ JSON.stringify({ values: [["Categoría"]] }) }}'),
    }),
    { ...reintentar, credentials: cred.sheets, y: 300 }),
  si("¿Tenés planilla de precios?", 1440, `={{ ${config("precios")} !== '' }}`),
  // Si la planilla de precios falla, las facturas se cargan igual (y el Historial lo dice).
  nodo("Leer la planilla de precios", "n8n-nodes-base.httpRequest", 4.2, 1680,
    google("sheets", "GET", urlPlanilla("precios", ""), { ...consulta({ fields: "sheets.properties(sheetId,title)" }) }),
    { ...reintentar, executeOnce: true, onError: "continueRegularOutput", credentials: cred.sheets, y: 300 }),
  codigoNodo("Elegir la pestaña de precios", 1920, "elegir-pestania-precios.js", false, { y: 300 }),
  nodo("Leer los títulos de precios", "n8n-nodes-base.httpRequest", 4.2, 2160,
    google("sheets", "GET", urlPlanilla("precios", " + '/values/' + encodeURIComponent($json.hoja + '!1:1')")),
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 300 }),
);
fila(600);
nodos.push(
  nodo("Buscar las carpetas en Drive", "n8n-nodes-base.httpRequest", 4.2, 0,
    google("drive", "GET", "https://www.googleapis.com/drive/v3/files", {
      ...consulta({
        q: "={{ $('¿Hay facturas nuevas?').first().json.consultaCarpetas }}",
        fields: "files(id,name,appProperties)",
        spaces: "drive",
        pageSize: "100",
      }),
    }), { ...reintentar, credentials: cred.drive }),
  codigoNodo("Carpetas", 240, "carpetas.js"),
  si("¿Falta la carpeta Facturas?", 480, "={{ $json.faltaRaiz }}"),
  nodo("Crear la carpeta Facturas", "n8n-nodes-base.httpRequest", 4.2, 720,
    google("drive", "POST", "https://www.googleapis.com/drive/v3/files", {
      ...consulta({ fields: "id" }),
      ...cuerpoJson("={{ JSON.stringify($json.nuevaRaiz) }}"),
    }), { ...reintentar, credentials: cred.drive, y: 800 }),
  codigoNodo("Carpeta Facturas lista", 960, "carpeta-raiz-lista.js"),
  si("¿Falta la carpeta del mes?", 1200, "={{ $json.faltaMes }}"),
  nodo("Crear la carpeta del mes", "n8n-nodes-base.httpRequest", 4.2, 1440,
    google("drive", "POST", "https://www.googleapis.com/drive/v3/files", {
      ...consulta({ fields: "id" }),
      ...cuerpoJson("={{ JSON.stringify($json.nuevaDelMes) }}"),
    }), { ...reintentar, credentials: cred.drive, y: 800 }),
  codigoNodo("Carpetas listas", 1680, "carpetas-listas.js"),
);

// --- Por cada mail y cada PDF ---
fila(1000);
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
  // Una vez para todas: así se notan también las que llegaron dos veces en la misma vuelta.
  codigoNodo("Datos de la factura", 1200, "datos-factura.js"),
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
  codigoNodo("Armar los precios", 2640, "armar-precios.js", true),
  si("¿Hay precios para anotar?", 2880, "={{ $json.hayPrecios }}"),
  nodo("Cargar los precios", "n8n-nodes-base.httpRequest", 4.2, 3120,
    google("sheets", "POST",
      `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("precios")} + '/values/' + encodeURIComponent($json.hojaPrecios + '!A1') + ':append' }}`,
      {
        ...consulta({ valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS" }),
        ...cuerpoJson("={{ JSON.stringify($json.cuerpoPrecios) }}"),
        options: deAUno(500),
      }),
    // Si falla, la factura ya quedó: el Historial lo dice.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 1200 }),
  codigoNodo("Armar el detalle", 3360, "armar-detalle.js", true),
  codigoNodo("Armar el aviso", 3360, "armar-aviso.js", true, { y: 1250 }),
  nodo("Registrar en el historial", "n8n-nodes-base.httpRequest", 4.2, 3600,
    alWeb("%%motor.callbackUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      resultado: "={{ $json.resultado }}",
      detalle: "={{ $json.detalle }}",
      clave: "={{ $json.mensajeId }}",
      n8n_ejecucion_id: "={{ $execution.id }}",
    }),
    reintentar),
);

// --- Conexiones ---
const connections = {
  "Cada 10 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Armar la búsqueda", "Buscar facturas en Gmail", "Mails encontrados",
  "Filtrar las ya cargadas", "¿Hay facturas nuevas?", "Leer la planilla de gastos", "Elegir la pestaña",
  "Leer las facturas cargadas", "Columnas de la planilla", "¿Falta la columna Categoría?",
]);
enCadena(connections, ["Leer la planilla de precios", "Elegir la pestaña de precios", "Leer los títulos de precios", "Buscar las carpetas en Drive"]);
enCadena(connections, ["Buscar las carpetas en Drive", "Carpetas", "¿Falta la carpeta Facturas?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Falta la columna Categoría?": salidas(a("Agregar la columna Categoría"), a("¿Tenés planilla de precios?")),
  "Agregar la columna Categoría": salidas(a("¿Tenés planilla de precios?")),
  "¿Tenés planilla de precios?": salidas(a("Leer la planilla de precios"), a("Buscar las carpetas en Drive")),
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
  "Cargar en la planilla": salidas(a("Armar los precios"), a("Armar el aviso")),
  "Armar los precios": salidas(a("¿Hay precios para anotar?")),
  "¿Hay precios para anotar?": salidas(a("Cargar los precios"), a("Armar el detalle")),
  "Cargar los precios": salidas(a("Armar el detalle")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
  "Armar el aviso": salidas(a("Registrar en el historial")),
});

revisar(nodos, connections);

const plantilla = {
  name: "Facturas recibidas a planilla",
  nodes: nodos,
  connections,
  settings: { executionOrder: "v1", timezone: "America/Argentina/Buenos_Aires" },
};
writeFileSync(destino, JSON.stringify(plantilla, null, 2) + "\n", "utf8");
console.log(`Escrita ${destino}: ${nodos.length} nodos`);
