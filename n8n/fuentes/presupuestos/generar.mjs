// Genera n8n/templates/presupuestos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/presupuestos/generar.mjs
//
// Siempre lee la planilla de presupuestos (y la lista de precios, si hay).
// Dos trabajos:
// 1. Pedidos de la web (webhook «Ejecutar ahora», con el secreto de la web; la
//    web espera la respuesta): «ver» un presupuesto para la página del link
//    del cliente, o «responder» (aceptar o rechazar) → se anota en la
//    planilla → se le contesta a la web → aviso para vos → Historial.
// 2. La vuelta (cada 15 minutos, o con «Probar ahora»): qué hacer con cada
//    presupuesto según su «Estado» → descarta los mails ya mandados → la web
//    firma los links → un mail por presupuesto → borradores con IA (si
//    elegiste) → todo lo que cambia, a la planilla en un solo pedido →
//    Historial (solo si pasó algo).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoHistorial,
  nodoIA, nodosPlanilla, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "presupuestos.json");

const constructor = armador(aqui, {
  prefijoNodos: "5b2e8c47-1d9a-4f6e-b3c8",
  prefijoCondiciones: "e1a7d4c9-8b3f-4a2e-9c6d",
  prefijoAsignaciones: "c3f9b6e2-5a8d-4e1b-a7c4",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const planilla = (resto) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")}${resto} }}`;
const anotarEnLaPlanilla = (name, x, cuerpo, extra = {}) =>
  nodo(name, "n8n-nodes-base.httpRequest", 4.2, x,
    google("sheets", "POST", planilla(" + '/values:batchUpdate'"), {
      // USER_ENTERED: fechas y montos quedan como fechas y números (los textos de afuera van con apóstrofo, ver seguro()).
      ...cuerpoJson(`={{ JSON.stringify(${cuerpo}) }}`),
    }),
    { ...reintentar, credentials: cred.sheets, ...extra });

/** Le contesta a la web, que está esperando. */
const responder = (name, x, cuerpo, extra = {}) =>
  nodo(name, "n8n-nodes-base.respondToWebhook", 1.1, x, {
    respondWith: "json",
    responseBody: `={{ JSON.stringify(${cuerpo}) }}`,
    options: {},
  }, extra);

const nodos = [
  nodo("Cada 15 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 15 }] },
  }, { y: 0 }),
  // Lo usan la web (ver y responder) y «Probar ahora»: siempre contesta un nodo «Responder…».
  // n8n exige el secreto de la web en el encabezado x-vz-secreto (credencial compartida).
  nodo("Ejecutar ahora", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    authentication: "headerAuth",
    responseMode: "responseNode",
    options: {},
  }, { y: 200, webhookId: "%%automatizacion.id%%", credentials: { httpHeaderAuth: { id: "%%motor.credencialWeb%%", name: "Web" } } }),
  datos(240, [
    ["planilla", "%%config.planillaPresupuestos.id%%", "string"],
    ["gid", "%%config.planillaPresupuestos.gid%%", "string"],
    ["precios", "%%config.planillaPrecios.id%%", "string"],
    ["preciosGid", "%%config.planillaPrecios.gid%%", "string"],
    ["diasValidez", "%%config.diasValidez%%", "number"],
    ["diasRecordatorio", "%%config.diasRecordatorio%%", "number"],
    ["armarConIA", "%%config.armarConIA%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
  codigoNodo("Qué pide la web", 480, "que-pide-la-web.js", false, { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, {
    x: 720,
    leer: "Leer la planilla de presupuestos",
    datos: "Leer los presupuestos",
    pestania: "elegir-pestania.js",
  }),
  si("¿Tenés lista de precios?", 1440, `={{ ${config("precios")} !== '' }}`),
  nodo("Leer la lista de precios", "n8n-nodes-base.httpRequest", 4.2, 1680,
    google("sheets", "GET", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("precios")} }}`, {
      ...consulta({
        includeGridData: "true",
        fields: "sheets(properties(sheetId,title),data(rowData(values(formattedValue,effectiveValue))))",
      }),
    }),
    { ...reintentar, executeOnce: true, credentials: cred.sheets, y: 0 }),
  si("¿Pide algo?", 1920, "={{ $('Qué pide la web').first().json.accion !== '' }}"),
);
// Pedidos de la web (arriba).
fila(-200);
nodos.push(
  codigoNodo("Buscar el presupuesto", 2160, "buscar-presupuesto.js"),
  si("¿Hay que anotar la respuesta?", 2400, "={{ $json.anotar }}"),
  // Si falla, la web le dice al cliente que pruebe de nuevo (y el error va al Historial).
  anotarEnLaPlanilla("Anotar la respuesta", 2640, "$json.cuerpo", { y: -300 }),
  responder("Responder: anotada", 2880, "$('Buscar el presupuesto').first().json.respuesta", { y: -300 }),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 3120,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $('Buscar el presupuesto').first().json.aviso.asunto }}",
      "={{ $('Buscar el presupuesto').first().json.aviso.texto }}", {
        replyTo: "={{ $('Buscar el presupuesto').first().json.aviso.responderA }}",
      }),
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -300 }),
  codigoNodo("Detalle de la respuesta", 3360, "detalle-respuesta.js", false, { y: -300 }),
  responder("Responder el presupuesto", 2640, "$json.respuesta", { y: -100 }),
);
// La vuelta de siempre (abajo).
fila(400);
nodos.push(
  si("¿La dispararon a mano?", 2160, "={{ $('Qué pide la web').first().json.aMano }}", { y: 300 }),
  responder("Responder: ya va", 2400, "{ ok: true }", { y: 300 }),
  codigoNodo("Qué hacer", 2640, "que-hacer.js"),
  si("¿Hay mails?", 2880, "={{ $json.ids !== '' }}"),
  nodo("Filtrar los ya enviados", "n8n-nodes-base.httpRequest", 4.2, 3120,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('Qué hacer').first().json.ids }}" }),
    { ...reintentar, y: 300 }),
  nodo("Pedir los links", "n8n-nodes-base.httpRequest", 4.2, 3360,
    alWeb("%%motor.presupuestosUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      presupuestos: "={{ JSON.stringify($('Qué hacer').first().json.links) }}",
    }),
    { ...reintentar, y: 300 }),
  codigoNodo("Un mail por presupuesto", 3600, "un-mail-por-presupuesto.js", false, { y: 300 }),
  si("¿Hay mails para mandar?", 3840, "={{ !$json.nada }}", { y: 300 }),
  nodo("Mandar los presupuestos", "n8n-nodes-base.gmail", 2.1, 4080,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta en la vuelta siguiente).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 300 }),
  codigoNodo("Resultado de los envíos", 4320, "resultado-envios.js"),
  si("¿Hay borradores?", 4560, "={{ $('Qué hacer').first().json.borradores.length > 0 }}"),
  codigoNodo("Pedir los borradores", 4800, "pedir-borradores.js", false, { y: 300 }),
  // Si la IA falla, el presupuesto igual queda en «Revisar» con el motivo (items emparejados por índice).
  nodoIA(nodo, "Armar el borrador con IA", 5040, "pedidoIA", { onError: "continueRegularOutput", y: 300 }),
  codigoNodo("Juntar los cambios", 5280, "juntar-cambios.js"),
  si("¿Hay que anotar?", 5520, "={{ $json.hayQueAnotar }}"),
  // Si falla, el Historial lo dice; lo que ya se mandó no se repite (tiene su clave).
  anotarEnLaPlanilla("Anotar en la planilla", 5760, "$json.cuerpo", { onError: "continueRegularOutput", y: 300 }),
  codigoNodo("Armar el detalle", 6000, "armar-detalle.js"),
  si("¿Hay que anotarlo en el historial?", 6240, "={{ $json.registrar }}"),
  nodoHistorial(nodo, 6480, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada 15 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Qué pide la web", "Leer la planilla de presupuestos", "Elegir la pestaña",
  "Leer los presupuestos", "¿Tenés lista de precios?",
]);
enCadena(connections, ["Buscar el presupuesto", "¿Hay que anotar la respuesta?"]);
enCadena(connections, ["Anotar la respuesta", "Responder: anotada", "Avisarte", "Detalle de la respuesta", "¿Hay que anotarlo en el historial?"]);
enCadena(connections, ["Responder: ya va", "Qué hacer", "¿Hay mails?"]);
enCadena(connections, ["Filtrar los ya enviados", "Pedir los links", "Un mail por presupuesto", "¿Hay mails para mandar?"]);
enCadena(connections, ["Mandar los presupuestos", "Resultado de los envíos", "¿Hay borradores?"]);
enCadena(connections, ["Pedir los borradores", "Armar el borrador con IA", "Juntar los cambios", "¿Hay que anotar?"]);
enCadena(connections, ["Anotar en la planilla", "Armar el detalle", "¿Hay que anotarlo en el historial?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Tenés lista de precios?": salidas(a("Leer la lista de precios"), a("¿Pide algo?")),
  "Leer la lista de precios": salidas(a("¿Pide algo?")),
  "¿Pide algo?": salidas(a("Buscar el presupuesto"), a("¿La dispararon a mano?")),
  "¿Hay que anotar la respuesta?": salidas(a("Anotar la respuesta"), a("Responder el presupuesto")),
  "¿La dispararon a mano?": salidas(a("Responder: ya va"), a("Qué hacer")),
  "¿Hay mails?": salidas(a("Filtrar los ya enviados"), a("Resultado de los envíos")),
  "¿Hay mails para mandar?": salidas(a("Mandar los presupuestos"), a("Resultado de los envíos")),
  "¿Hay borradores?": salidas(a("Pedir los borradores"), a("Juntar los cambios")),
  "¿Hay que anotar?": salidas(a("Anotar en la planilla"), a("Armar el detalle")),
  "¿Hay que anotarlo en el historial?": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Presupuestos", nodos, connections);
