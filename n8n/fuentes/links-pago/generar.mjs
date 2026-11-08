// Genera n8n/templates/links-pago.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/links-pago/generar.mjs
//
// Recorrido (cada 30 minutos, o con «Probar ahora»): lee la planilla de
// cobros → crea en Mercado Pago los links marcados «Generar» → busca el pago
// de los que esperan (por su referencia) → todo lo que cambia, a la planilla
// en un solo pedido → el link a cada cliente y un recordatorio a los que no
// pagaron (sin repetir; si la planilla falló, ningún mail) → Historial (solo
// si pasó algo).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora, nodoHistorial,
  nodosPlanilla, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "links-pago.json");

const constructor = armador(aqui, {
  prefijoNodos: "9c3e7a15-6b2d-4f8a-d1e9",
  prefijoCondiciones: "a4d8f1b7-2c6e-4a9d-b3f5",
  prefijoAsignaciones: "d2b6e9f4-8a1c-4e5b-9f7a",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const mp = { authentication: "genericCredentialType", genericAuthType: "oAuth2Api" };
// Si falla uno, siguen los demás (el código de después lo cuenta y lo reintenta).
const sigue = { ...reintentar, onError: "continueRegularOutput", credentials: cred.mercadoPago };

const nodos = [
  nodo("Cada 30 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 30 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaCobros.id%%", "string"],
    ["gid", "%%config.planillaCobros.gid%%", "string"],
    ["diasVence", "%%config.diasVence%%", "number"],
    ["diasRecordatorio", "%%config.diasRecordatorio%%", "number"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, { x: 480, leer: "Leer la planilla de cobros", datos: "Leer los cobros" }),
  codigoNodo("Qué hacer", 1200, "que-hacer.js"),
  si("¿Hay links para crear?", 1440, "={{ $json.generar.length > 0 }}"),
  codigoNodo("Un pedido por link", 1680, "pedidos-de-links.js", false, { y: 0 }),
  nodo("Crear el link", "n8n-nodes-base.httpRequest", 4.2, 1920, {
    method: "POST",
    url: "https://api.mercadopago.com/checkout/preferences",
    ...mp,
    ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
    options: {},
  }, { ...sigue, y: 0 }),
  codigoNodo("Links creados", 2160, "links-creados.js"),
  si("¿Hay cobros para revisar?", 2400, "={{ $('Qué hacer').first().json.esperando.length > 0 }}"),
  codigoNodo("Un pedido por cobro", 2640, "pedidos-de-busqueda.js", false, { y: 0 }),
  nodo("Buscar el pago", "n8n-nodes-base.httpRequest", 4.2, 2880, {
    method: "GET",
    url: "https://api.mercadopago.com/v1/payments/search",
    ...mp,
    ...consulta({ external_reference: "={{ $json.ref }}", sort: "date_created", criteria: "desc", limit: "20" }),
    options: {},
  }, { ...sigue, y: 0 }),
  codigoNodo("Pagos encontrados", 3120, "pagos-encontrados.js"),
  codigoNodo("Juntar los cambios", 3360, "juntar-cambios.js"),
  si("¿Hay que anotar?", 3600, "={{ $json.hayQueAnotar }}"),
  nodo("Anotar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 3840,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
      // USER_ENTERED: fechas y montos quedan como fechas y números (los textos de afuera van con apóstrofo).
      ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
    }),
    // Si falla, el Historial lo dice y no sale ningún mail (ver a-quienes-escribirles.js).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 0 }),
  codigoNodo("A quiénes escribirles", 4080, "a-quienes-escribirles.js"),
  si("¿Hay a quién escribirle?", 4320, "={{ $json.ids !== '' }}"),
  nodo("Filtrar los ya enviados", "n8n-nodes-base.httpRequest", 4.2, 4560,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('A quiénes escribirles').first().json.ids }}" }),
    { ...reintentar, y: 0 }),
  codigoNodo("Un mail por cliente", 4800, "un-mail-por-cliente.js", false, { y: 0 }),
  si("¿Hay mails para mandar?", 5040, "={{ !$json.nada }}", { y: 0 }),
  nodo("Mandar los mails", "n8n-nodes-base.gmail", 2.1, 5280,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta en la vuelta siguiente).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -100 }),
  codigoNodo("Resultado de los envíos", 5520, "resultado-envios.js"),
  codigoNodo("Armar el detalle", 5760, "armar-detalle.js"),
  si("¿Hay que anotarlo en el historial?", 6000, "={{ $json.registrar }}"),
  nodoHistorial(nodo, 6240, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada 30 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de cobros", "Elegir la pestaña", "Leer los cobros", "Qué hacer",
  "¿Hay links para crear?",
]);
enCadena(connections, ["Un pedido por link", "Crear el link", "Links creados", "¿Hay cobros para revisar?"]);
enCadena(connections, ["Un pedido por cobro", "Buscar el pago", "Pagos encontrados", "Juntar los cambios", "¿Hay que anotar?"]);
enCadena(connections, ["Anotar en la planilla", "A quiénes escribirles", "¿Hay a quién escribirle?"]);
enCadena(connections, ["Filtrar los ya enviados", "Un mail por cliente", "¿Hay mails para mandar?"]);
enCadena(connections, ["Mandar los mails", "Resultado de los envíos", "Armar el detalle", "¿Hay que anotarlo en el historial?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay links para crear?": salidas(a("Un pedido por link"), a("Links creados")),
  "¿Hay cobros para revisar?": salidas(a("Un pedido por cobro"), a("Pagos encontrados")),
  "¿Hay que anotar?": salidas(a("Anotar en la planilla"), a("A quiénes escribirles")),
  "¿Hay a quién escribirle?": salidas(a("Filtrar los ya enviados"), a("Resultado de los envíos")),
  "¿Hay mails para mandar?": salidas(a("Mandar los mails"), a("Resultado de los envíos")),
  "¿Hay que anotarlo en el historial?": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Links de pago con seguimiento", nodos, connections);
