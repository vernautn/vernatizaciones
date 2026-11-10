// Genera n8n/templates/pagos-proveedores.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/pagos-proveedores/generar.mjs
//
// Siempre lee la planilla de gastos. Dos trabajos:
// 1. Pedidos de la web (webhook «Ejecutar ahora», con el secreto de la web; la
//    web espera la respuesta): «ver» las facturas para la página del link, o
//    «aprobar», «rechazar» y «pagar» → se revisa de nuevo el estado → se anota
//    en la planilla → se le contesta a la web → Historial.
// 2. La vuelta (todos los días a la hora elegida, o con «Probar ahora»): un
//    aviso por persona con su link → Historial. Nada se paga: se anota.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoHistorial, nodosPlanilla,
  reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "pagos-proveedores.json");

const constructor = armador(aqui, {
  prefijoNodos: "d3a8f2c6-4b9e-4f1a-b7d5",
  prefijoCondiciones: "b6e1c9a4-2f7d-4a3b-9e8c",
  prefijoAsignaciones: "f8c4a2e6-9d1b-4e5f-a3c7",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

/** Le contesta a la web, que está esperando. */
const responder = (name, x, cuerpo, extra = {}) =>
  nodo(name, "n8n-nodes-base.respondToWebhook", 1.1, x, {
    respondWith: "json",
    responseBody: `={{ JSON.stringify(${cuerpo}) }}`,
    options: {},
  }, extra);

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  // Lo usan la web (ver, aprobar, rechazar y pagar) y «Probar ahora»: siempre contesta un nodo «Responder…».
  // n8n exige el secreto de la web en el encabezado x-vz-secreto (credencial compartida).
  nodo("Ejecutar ahora", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    authentication: "headerAuth",
    responseMode: "responseNode",
    options: {},
  }, { y: 200, webhookId: "%%automatizacion.id%%", credentials: { httpHeaderAuth: { id: "%%motor.credencialWeb%%", name: "Web" } } }),
  datos(240, [
    ["planilla", "%%config.planillaGastos.id%%", "string"],
    ["gid", "%%config.planillaGastos.gid%%", "string"],
    ["aprobadores", "%%config.aprobadores.lista%%", "string"],
    ["montoAprobacion", "%%config.montoAprobacion%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["diasAntes", "%%config.diasAntes%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
  codigoNodo("Qué pide la web", 480, "que-pide-la-web.js", false, { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, { x: 720, leer: "Leer la planilla de gastos", datos: "Leer las facturas" }),
  si("¿Pide algo?", 1440, "={{ $('Qué pide la web').first().json.accion !== '' }}"),
);
// Pedidos de la web (arriba).
fila(-200);
nodos.push(
  codigoNodo("Atender el pedido", 1680, "atender-pedido.js"),
  si("¿Hay que anotar?", 1920, "={{ $json.anotar }}"),
  // Si falla, la web le dice a la persona que pruebe de nuevo (y el error va al Historial).
  nodo("Anotar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 2160,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
    }),
    { ...reintentar, credentials: cred.sheets, y: -300 }),
  responder("Responder: anotado", 2400, "$('Atender el pedido').first().json.respuesta", { y: -300 }),
  codigoNodo("Detalle del pedido", 2640, "detalle-pedido.js", false, { y: -300 }),
  responder("Responder el pedido", 2160, "$json.respuesta", { y: -100 }),
);
// La vuelta de siempre (abajo).
fila(400);
nodos.push(
  si("¿La dispararon a mano?", 1680, "={{ $('Qué pide la web').first().json.aMano }}", { y: 300 }),
  responder("Responder: ya va", 1920, "{ ok: true }", { y: 300 }),
  codigoNodo("Qué avisar", 2160, "que-avisar.js"),
  si("¿Hay a quién avisarle?", 2400, "={{ $json.ids !== '' }}"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 2640,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('Qué avisar').first().json.ids }}" }),
    { ...reintentar, y: 300 }),
  nodo("Pedir los links", "n8n-nodes-base.httpRequest", 4.2, 2880,
    alWeb("%%motor.pagosProveedoresUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      personas: "={{ JSON.stringify($('Qué avisar').first().json.personas.map(p => ({ mail: p.mail, rol: p.rol }))) }}",
    }),
    { ...reintentar, y: 300 }),
  codigoNodo("Un mail por persona", 3120, "un-mail-por-persona.js", false, { y: 300 }),
  si("¿Hay mails para mandar?", 3360, "={{ !$json.nada }}", { y: 300 }),
  nodo("Mandar los avisos", "n8n-nodes-base.gmail", 2.1, 3600,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta en la próxima vuelta).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 300 }),
  codigoNodo("Armar el detalle", 3840, "armar-detalle.js"),
  nodoHistorial(nodo, 4080, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Qué pide la web", "Leer la planilla de gastos", "Elegir la pestaña", "Leer las facturas", "¿Pide algo?"]);
enCadena(connections, ["Atender el pedido", "¿Hay que anotar?"]);
enCadena(connections, ["Anotar en la planilla", "Responder: anotado", "Detalle del pedido", "Registrar en el historial"]);
enCadena(connections, ["Responder: ya va", "Qué avisar", "¿Hay a quién avisarle?"]);
enCadena(connections, ["Filtrar los ya avisados", "Pedir los links", "Un mail por persona", "¿Hay mails para mandar?"]);
enCadena(connections, ["Mandar los avisos", "Armar el detalle", "Registrar en el historial"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Pide algo?": salidas(a("Atender el pedido"), a("¿La dispararon a mano?")),
  "¿Hay que anotar?": salidas(a("Anotar en la planilla"), a("Responder el pedido")),
  "¿La dispararon a mano?": salidas(a("Responder: ya va"), a("Qué avisar")),
  "¿Hay a quién avisarle?": salidas(a("Filtrar los ya avisados"), a("Armar el detalle")),
  "¿Hay mails para mandar?": salidas(a("Mandar los avisos"), a("Armar el detalle")),
});

escribirPlantilla(destino, "Pagos a proveedores", nodos, connections);
