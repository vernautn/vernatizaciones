// Genera n8n/templates/respuestas-resenas.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/respuestas-resenas/generar.mjs
//
// Recorrido (cada 30 minutos, o con «Probar ahora»): lee la planilla de
// reseñas → las que no tienen respuesta sugerida (hasta 5) → la IA escribe
// una respuesta por cada una y dice si es negativa → a la planilla, en un
// solo pedido → un aviso por cada negativa (una sola vez) → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora, nodoHistorial,
  nodoIA, nodosPlanilla, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "respuestas-resenas.json");

const constructor = armador(aqui, {
  prefijoNodos: "4f8a2c63-9e1d-4b5a-f2c7",
  prefijoCondiciones: "b2e7f4a9-3d8c-4e6b-a1f5",
  prefijoAsignaciones: "d9c4a1e6-5f2b-4a8d-c3e9",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Cada 30 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 30 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaResenas.id%%", "string"],
    ["gid", "%%config.planillaResenas.gid%%", "string"],
    ["umbralNegativa", "%%config.umbralNegativa%%", "number"],
    ["contacto", "%%config.contacto%%", "string"],
    ["infoNegocio", "%%config.infoNegocio%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, { x: 480, leer: "Leer la planilla de reseñas", datos: "Leer las reseñas" }),
  codigoNodo("Qué hacer", 1200, "que-hacer.js"),
  si("¿Hay reseñas sin respuesta?", 1440, "={{ $json.pendientes.length > 0 }}"),
  codigoNodo("Pedidos a la IA", 1680, "pedidos-a-la-ia.js", false, { y: 0 }),
  // Si la IA falla con una, queda sin respuesta y se vuelve a intentar (items emparejados por índice).
  nodoIA(nodo, "Pensar las respuestas con IA", 1920, "pedidoIA", { onError: "continueRegularOutput", y: 0 }),
  codigoNodo("Juntar", 2160, "juntar.js", false, { y: 0 }),
  si("¿Hay que anotar?", 2400, "={{ $json.hayQueAnotar }}", { y: 0 }),
  nodo("Anotar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 2640,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson("={{ JSON.stringify($('Juntar').first().json.cuerpo) }}"),
    }),
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: -100 }),
  si("¿Hay negativas?", 2880, "={{ $('Juntar').first().json.ids !== '' }}", { y: 0 }),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 3120,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('Juntar').first().json.ids }}" }),
    { ...reintentar, y: -100 }),
  codigoNodo("Avisos", 3360, "avisos.js", false, { y: -100 }),
  si("¿Hay avisos?", 3600, "={{ !$json.nada }}", { y: -100 }),
  nodo("Mandar los avisos", "n8n-nodes-base.gmail", 2.1, 3840,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -200 }),
  codigoNodo("Armar el detalle", 4080, "armar-detalle.js"),
  si("¿Hay que anotarlo en el historial?", 4320, "={{ $json.registrar }}"),
  nodoHistorial(nodo, 4560, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada 30 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de reseñas", "Elegir la pestaña", "Leer las reseñas", "Qué hacer",
  "¿Hay reseñas sin respuesta?",
]);
enCadena(connections, ["Pedidos a la IA", "Pensar las respuestas con IA", "Juntar", "¿Hay que anotar?"]);
enCadena(connections, ["Anotar en la planilla", "¿Hay negativas?"]);
enCadena(connections, ["Filtrar los ya avisados", "Avisos", "¿Hay avisos?"]);
enCadena(connections, ["Mandar los avisos", "Armar el detalle", "¿Hay que anotarlo en el historial?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay reseñas sin respuesta?": salidas(a("Pedidos a la IA"), a("Armar el detalle")),
  "¿Hay que anotar?": salidas(a("Anotar en la planilla"), a("¿Hay negativas?")),
  "¿Hay negativas?": salidas(a("Filtrar los ya avisados"), a("Armar el detalle")),
  "¿Hay avisos?": salidas(a("Mandar los avisos"), a("Armar el detalle")),
  "¿Hay que anotarlo en el historial?": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Respuestas sugeridas para tus reseñas", nodos, connections);
