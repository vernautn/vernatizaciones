// Genera n8n/templates/devoluciones-mercadopago.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/devoluciones-mercadopago/generar.mjs
//
// Dos trabajos:
// 1. Pedidos de la web (webhook «Ejecutar ahora», la web espera la respuesta):
//    «ver» un pago o «devolver» uno que alguien de la empresa aprobó en el
//    panel. n8n exige el secreto de la web en el webhook. Se lee el pago, se
//    revisa (cobro de esta cuenta, aprobado, monto hasta lo que queda por
//    devolver) y recién ahí se devuelve, con el id del pedido como clave de
//    idempotencia (reintentar no devuelve dos veces).
// 2. Seguimiento (cada una hora, o con «Probar ahora»): busca las devoluciones
//    de los cobros de la cuenta → descarta las ya avisadas → un aviso para vos
//    y, si elegiste, un mail a cada cliente → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, mail, nodoBuscarPagosMP, nodoHistorial,
  nodosMailsAClientes, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "devoluciones-mercadopago.json");

const constructor = armador(aqui, {
  prefijoNodos: "1c6d9e48-7f2a-4b5c-8e3d",
  prefijoCondiciones: "b8f3d6a2-4e9c-4a7b-d5e1",
  prefijoAsignaciones: "e9a4c2f7-3d6b-4c8e-a7f2",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const mp = { authentication: "genericCredentialType", genericAuthType: "oAuth2Api" };
const sigue = { onError: "continueRegularOutput", credentials: cred.mercadoPago };

/** Le contesta a la web, que está esperando. */
const responder = (name, x, cuerpo, extra = {}) =>
  nodo(name, "n8n-nodes-base.respondToWebhook", 1.1, x, {
    respondWith: "json",
    responseBody: `={{ JSON.stringify(${cuerpo}) }}`,
    options: {},
  }, extra);

const nodos = [
  nodo("Cada una hora", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "hours", hoursInterval: 1 }] },
  }, { y: 0 }),
  // Lo usan la web (ver y devolver) y «Probar ahora»: siempre contesta un nodo «Responder…».
  // n8n exige el secreto de la web en el encabezado x-vz-secreto (credencial compartida).
  nodo("Ejecutar ahora", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    authentication: "headerAuth",
    responseMode: "responseNode",
    options: {},
  }, { y: 200, webhookId: "%%automatizacion.id%%", credentials: { httpHeaderAuth: { id: "%%motor.credencialWeb%%", name: "Web" } } }),
  datos(240, [
    ["desde", "%%automatizacion.desde%%", "number"],
    ["cuenta", "%%mercadopago.cuenta%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["escribirAlCliente", "%%config.escribirAlCliente%%", "string"],
    ["textoCliente", "%%config.textoCliente%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
  codigoNodo("Qué pide la web", 480, "que-pide-la-web.js", false, { y: 100 }),
  si("¿Pide algo?", 720, "={{ $json.accion !== '' }}", { y: 100 }),
];
// Pedidos de la web (arriba).
fila(-200);
nodos.push(
  si("¿Trae el número de operación?", 960, "={{ $json.pago !== '' }}"),
  nodo("Leer el pago", "n8n-nodes-base.httpRequest", 4.2, 1200, {
    method: "GET",
    url: "={{ 'https://api.mercadopago.com/v1/payments/' + $json.pago }}",
    ...mp,
    options: {},
  }, { ...reintentar, ...sigue }),
  codigoNodo("Revisar el pago", 1440, "revisar-el-pago.js"),
  si("¿Hay que devolver?", 1680, "={{ $json.devolver }}"),
  nodo("Devolver el pago", "n8n-nodes-base.httpRequest", 4.2, 1920, {
    method: "POST",
    url: "={{ 'https://api.mercadopago.com/v1/payments/' + $json.pago + '/refunds' }}",
    ...mp,
    sendHeaders: true,
    // Con la misma clave, Mercado Pago no devuelve dos veces (se puede reintentar sin miedo).
    headerParameters: { parameters: [{ name: "X-Idempotency-Key", value: "={{ $json.clave }}" }] },
    ...cuerpoJson("={{ JSON.stringify({ amount: $json.monto }) }}"),
    options: {},
  }, { ...reintentar, ...sigue }),
  codigoNodo("Resultado de la devolución", 2160, "resultado-devolucion.js"),
  responder("Responder la devolución", 2400, "$json"),
  responder("Responder el pago", 1920, "$json.respuesta", { y: -40 }),
  responder("Responder: falta el pago", 1200, "{ ok: false, motivo: 'Falta el número de operación.' }", { y: -60 }),
);
// Seguimiento de las devoluciones (abajo).
fila(400);
nodos.push(
  si("¿La dispararon a mano?", 960, "={{ $json.aMano }}", { y: 300 }),
  responder("Responder: ya va", 1200, "{ ok: true }", { y: 300 }),
  codigoNodo("Armar la búsqueda", 1440, "armar-busqueda.js"),
  nodoBuscarPagosMP(nodo, {
    nombre: "Buscar las devoluciones",
    x: 1680,
    consulta: {
      range: "date_last_updated",
      begin_date: "={{ $json.desde }}",
      end_date: "NOW",
      sort: "date_last_updated",
      criteria: "desc",
    },
  }),
  codigoNodo("Devoluciones nuevas", 1920, "devoluciones-nuevas.js"),
  nodo("Filtrar las ya avisadas", "n8n-nodes-base.httpRequest", 4.2, 2160,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    reintentar),
  codigoNodo("A quiénes escribirles", 2400, "a-quienes-escribirles.js"),
  si("¿Hay que avisarte?", 2640, "={{ $json.aviso !== null }}"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 2880,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $('A quiénes escribirles').first().json.aviso.asunto }}",
      "={{ $('A quiénes escribirles').first().json.aviso.texto }}"),
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 300 }),
);
const mails = nodosMailsAClientes(constructor, { x: 3120, despues: "Armar el detalle" });
nodos.push(
  ...mails.nodos.map((n) => ({ ...n, position: [n.position[0], 500] })),
  codigoNodo("Armar el detalle", 4320, "armar-detalle.js"),
  nodoHistorial(nodo, 4560, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada una hora": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
  ...mails.connections,
};
enCadena(connections, ["Datos de la configuración", "Qué pide la web", "¿Pide algo?"]);
enCadena(connections, ["Leer el pago", "Revisar el pago", "¿Hay que devolver?"]);
enCadena(connections, ["Devolver el pago", "Resultado de la devolución", "Responder la devolución"]);
enCadena(connections, ["Responder: ya va", "Armar la búsqueda"]);
enCadena(connections, [
  "Armar la búsqueda", "Buscar las devoluciones", "Devoluciones nuevas", "Filtrar las ya avisadas", "A quiénes escribirles",
  "¿Hay que avisarte?",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Pide algo?": salidas(a("¿Trae el número de operación?"), a("¿La dispararon a mano?")),
  "¿Trae el número de operación?": salidas(a("Leer el pago"), a("Responder: falta el pago")),
  "¿Hay que devolver?": salidas(a("Devolver el pago"), a("Responder el pago")),
  "¿La dispararon a mano?": salidas(a("Responder: ya va"), a("Armar la búsqueda")),
  "¿Hay que avisarte?": salidas(a("Avisarte"), a("¿Hay a quién escribirle?")),
  "Avisarte": salidas(a("¿Hay a quién escribirle?")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Devoluciones de Mercado Pago", nodos, connections);
