// Genera n8n/templates/pago-mercadopago-venta.json (la plantilla que usa la web).
// El código de los nodos Code vive en los .js de esta carpeta: se edita ahí,
// se prueba con probar.mjs y se regenera la plantilla con:
//   node n8n/fuentes/pago-mercadopago-venta/generar.mjs
//
// Recorrido: cada 5 minutos busca en Mercado Pago los pagos aprobados de los
// últimos días → descarta los ya registrados → (una vez) elige la pestaña de
// la planilla de ventas (y la de pendientes, si la configuró) → por cada pago:
// carga la fila → anota la tarea de prepararlo (si hay planilla de pendientes)
// → manda el comprobante al cliente (si hay mail y texto) → Historial. Si la
// planilla de ventas falla, el pago no queda registrado y se reintenta en la
// vuelta siguiente; si falla la tarea, la venta queda y se avisa.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, datosTareas, deAUno, enCadena, google, mail, reintentar, revisar,
  salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "pago-mercadopago-venta.json");

const { nodo, fila, codigoNodo, si, datos } = armador(aqui, {
  prefijoNodos: "5d8f1b36-9e2a-4c7d-a3e8",
  prefijoCondiciones: "a2c6e4f1-8d3b-4a9e-b7c5",
  prefijoAsignaciones: "6f3a9c12-4e8d-4b1a-9e7f",
});
const planilla = (resto) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")}${resto} }}`;
const pendientes = (resto) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("pendientes")}${resto} }}`;
const PAGINA = 50;

// --- Disparadores y configuración ---
const nodos = [
  nodo("Cada 5 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 5 }] },
  }, { y: 0 }),
  nodo("Ejecutar ahora", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    responseMode: "onReceived",
    options: {},
  }, { y: 200, webhookId: "%%automatizacion.id%%" }),
  datos(240, [
    ["desde", "%%automatizacion.desde%%", "number"],
    ["cuenta", "%%mercadopago.cuenta%%", "string"],
    ["planilla", "%%config.planillaVentas.id%%", "string"],
    ["gid", "%%config.planillaVentas.gid%%", "string"],
    ["texto", "%%config.textoComprobante%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
    ...datosTareas,
  ], { y: 100 }),
];
fila(100);

// --- Buscar pagos nuevos ---
nodos.push(
  codigoNodo("Armar la búsqueda", 480, "armar-busqueda.js"),
  // Los más nuevos primero, de a 50 y hasta 10 páginas.
  nodo("Buscar los pagos", "n8n-nodes-base.httpRequest", 4.2, 720, {
    method: "GET",
    url: "https://api.mercadopago.com/v1/payments/search",
    authentication: "genericCredentialType",
    genericAuthType: "oAuth2Api",
    ...consulta({
      status: "approved",
      range: "date_approved",
      begin_date: "={{ $json.desde }}",
      end_date: "NOW",
      sort: "date_approved",
      criteria: "desc",
      limit: String(PAGINA),
    }),
    options: {
      pagination: {
        pagination: {
          paginationMode: "updateAParameterInEachRequest",
          parameters: { parameters: [{ type: "qs", name: "offset", value: `={{ $pageCount * ${PAGINA} }}` }] },
          paginationCompleteWhen: "other",
          completeExpression: `={{ ($response.body.results ?? []).length < ${PAGINA} }}`,
          limitPagesFetched: true,
          maxRequests: 10,
        },
      },
    },
  }, { ...reintentar, credentials: cred.mercadoPago }),
  codigoNodo("Pagos encontrados", 960, "pagos-encontrados.js"),
  nodo("Filtrar los ya registrados", "n8n-nodes-base.httpRequest", 4.2, 1200,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    reintentar),
  codigoNodo("¿Hay pagos nuevos?", 1440, "hay-nuevos.js"),
);

// --- Una vez por vuelta: dónde cargar ---
fila(400);
nodos.push(
  nodo("Leer la planilla de ventas", "n8n-nodes-base.httpRequest", 4.2, 0,
    google("sheets", "GET", planilla(""), { ...consulta({ fields: "sheets.properties(sheetId,title)" }) }),
    { ...reintentar, credentials: cred.sheets }),
  codigoNodo("Elegir la pestaña", 240, "elegir-pestania.js"),
  nodo("Leer los encabezados", "n8n-nodes-base.httpRequest", 4.2, 480,
    google("sheets", "GET", planilla(" + '/values/' + encodeURIComponent($json.hoja + '!1:1')")),
    { ...reintentar, credentials: cred.sheets }),
  // Si configuró la planilla de pendientes: dónde anotar las tareas. Si falla, las ventas se cargan igual.
  si("¿Anotar tareas?", 720, `={{ Boolean(${config("pendientes")}) }}`),
  nodo("Leer la planilla de pendientes", "n8n-nodes-base.httpRequest", 4.2, 960,
    google("sheets", "GET", pendientes(""), { ...consulta({ fields: "sheets.properties(sheetId,title)" }) }),
    { ...reintentar, onError: "continueErrorOutput", credentials: cred.sheets, y: 250 }),
  codigoNodo("Elegir la pestaña de pendientes", 1200, "../tareas/elegir-pestania.js", false, { onError: "continueErrorOutput", y: 250 }),
  nodo("Leer los títulos de pendientes", "n8n-nodes-base.httpRequest", 4.2, 1440,
    google("sheets", "GET", pendientes(" + '/values/' + encodeURIComponent($json.hoja + '!1:1')")),
    { ...reintentar, onError: "continueErrorOutput", credentials: cred.sheets, y: 250 }),
  codigoNodo("Un item por pago", 1680, "un-item-por-pago.js"),
);

// --- Por cada pago ---
fila(700);
nodos.push(
  codigoNodo("Armar la fila", 0, "armar-fila.js", true),
  nodo("Cargar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 240,
    google("sheets", "POST", planilla(" + '/values/' + encodeURIComponent($json.hoja + '!A1') + ':append'"), {
      ...consulta({ valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS" }),
      ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
      options: deAUno(500),
    }),
    { ...reintentar, onError: "continueErrorOutput", credentials: cred.sheets }),
  si("¿Anotar la tarea?", 480, "={{ Boolean($('Armar la fila').item.json.tarea) }}"),
  nodo("Anotar la tarea", "n8n-nodes-base.httpRequest", 4.2, 720,
    google("sheets", "POST",
      `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("pendientes")} + '/values/' + encodeURIComponent($('Armar la fila').item.json.tarea.hoja + '!A1') + ':append' }}`,
      {
        ...consulta({ valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS" }),
        ...cuerpoJson("={{ JSON.stringify($('Armar la fila').item.json.tarea.cuerpo) }}"),
        options: deAUno(500),
      }),
    // Si falla, la venta igual quedó cargada: se avisa en el Historial.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 600 }),
  si("¿Mandar el comprobante?", 960, "={{ $('Armar la fila').item.json.mandar }}"),
  nodo("Mandar el comprobante", "n8n-nodes-base.gmail", 2.1, 1200,
    mail("={{ $('Armar la fila').item.json.comprobante.para }}", "={{ $('Armar la fila').item.json.comprobante.asunto }}",
      "={{ $('Armar la fila').item.json.comprobante.texto }}", { senderName: `={{ ${config("empresa")} }}` }),
    // Si falla, la venta igual quedó cargada: se avisa en el Historial.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 600 }),
  codigoNodo("Armar el detalle", 1440, "armar-detalle.js", true),
  codigoNodo("Armar el aviso", 1440, "armar-aviso.js", false, { y: 900 }),
  nodo("Registrar en el historial", "n8n-nodes-base.httpRequest", 4.2, 1680,
    alWeb("%%motor.callbackUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      resultado: "={{ $json.resultado }}",
      detalle: "={{ $json.detalle }}",
      clave: "={{ $json.clave }}",
      n8n_ejecucion_id: "={{ $execution.id }}",
    }),
    reintentar),
);

// --- Conexiones ---
const connections = {
  "Cada 5 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Armar la búsqueda", "Buscar los pagos", "Pagos encontrados",
  "Filtrar los ya registrados", "¿Hay pagos nuevos?", "Leer la planilla de ventas", "Elegir la pestaña",
  "Leer los encabezados", "¿Anotar tareas?",
]);
enCadena(connections, ["Un item por pago", "Armar la fila", "Cargar en la planilla"]);
Object.assign(connections, {
  // Nodos con «continueErrorOutput»: salida 0 = bien, salida 1 = error. IF: salida 0 = sí, salida 1 = no.
  "¿Anotar tareas?": salidas(a("Leer la planilla de pendientes"), a("Un item por pago")),
  "Leer la planilla de pendientes": salidas(a("Elegir la pestaña de pendientes"), a("Un item por pago")),
  "Elegir la pestaña de pendientes": salidas(a("Leer los títulos de pendientes"), a("Un item por pago")),
  "Leer los títulos de pendientes": salidas(a("Un item por pago"), a("Un item por pago")),
  "Cargar en la planilla": salidas(a("¿Anotar la tarea?"), a("Armar el aviso")),
  "¿Anotar la tarea?": salidas(a("Anotar la tarea"), a("¿Mandar el comprobante?")),
  "Anotar la tarea": salidas(a("¿Mandar el comprobante?")),
  "¿Mandar el comprobante?": salidas(a("Mandar el comprobante"), a("Armar el detalle")),
  "Mandar el comprobante": salidas(a("Armar el detalle")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
  "Armar el aviso": salidas(a("Registrar en el historial")),
});

revisar(nodos, connections);

const plantilla = {
  name: "Pago de Mercado Pago → venta registrada",
  nodes: nodos,
  connections,
  settings: { executionOrder: "v1", timezone: "America/Argentina/Buenos_Aires" },
};
writeFileSync(destino, JSON.stringify(plantilla, null, 2) + "\n", "utf8");
console.log(`Escrita ${destino}: ${nodos.length} nodos`);
