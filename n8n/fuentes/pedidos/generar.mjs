// Genera n8n/templates/pedidos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/pedidos/generar.mjs
//
// Recorrido (cada 15 minutos, o con «Probar ahora»): lee la planilla de
// pedidos → qué estados cambiaron y si toca tu hoja del día → descarta los
// mails ya mandados → un mail por aviso (y tu hoja) → a la planilla, en un
// solo pedido, lo que hay que anotar (los avisos, solo si salieron) →
// Historial (solo si pasó algo).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora, nodoHistorial,
  nodosPlanilla, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "pedidos.json");

const constructor = armador(aqui, {
  prefijoNodos: "4f7b2d93-5e1a-4c8f-a6b2",
  prefijoCondiciones: "c8e5a1f7-9d2b-4e6c-b4a8",
  prefijoAsignaciones: "e3a7c9b5-1f4d-4a2e-8c6b",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Cada 15 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 15 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaPedidos.id%%", "string"],
    ["gid", "%%config.planillaPedidos.gid%%", "string"],
    ["avisarCliente", "%%config.avisarCliente%%", "string"],
    ["datosRetiro", "%%config.datosRetiro%%", "string"],
    ["diasDemora", "%%config.diasDemora%%", "number"],
    ["hora", "%%config.hora.numero%%", "number"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, { x: 480, leer: "Leer la planilla de pedidos", datos: "Leer los pedidos" }),
  codigoNodo("Qué hacer", 1200, "que-hacer.js"),
  si("¿Hay mails?", 1440, "={{ $json.ids !== '' }}"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1680,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('Qué hacer').first().json.ids }}" }),
    { ...reintentar, y: 0 }),
  codigoNodo("Un mail por aviso", 1920, "un-mail-por-aviso.js", false, { y: 0 }),
  si("¿Hay mails para mandar?", 2160, "={{ !$json.nada }}", { y: 0 }),
  nodo("Mandar los mails", "n8n-nodes-base.gmail", 2.1, 2400,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta en la vuelta siguiente).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -100 }),
  codigoNodo("Resultado de los envíos", 2640, "resultado-envios.js"),
  codigoNodo("Juntar los cambios", 2880, "juntar-cambios.js"),
  si("¿Hay que anotar?", 3120, "={{ $json.hayQueAnotar }}"),
  nodo("Anotar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 3360,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
    }),
    // Si falla, el Historial lo dice; los mails que salieron no se repiten (tienen su clave).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 0 }),
  codigoNodo("Armar el detalle", 3600, "armar-detalle.js"),
  si("¿Hay que anotarlo en el historial?", 3840, "={{ $json.registrar }}"),
  nodoHistorial(nodo, 4080, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada 15 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de pedidos", "Elegir la pestaña", "Leer los pedidos", "Qué hacer", "¿Hay mails?",
]);
enCadena(connections, ["Filtrar los ya avisados", "Un mail por aviso", "¿Hay mails para mandar?"]);
enCadena(connections, ["Mandar los mails", "Resultado de los envíos", "Juntar los cambios", "¿Hay que anotar?"]);
enCadena(connections, ["Anotar en la planilla", "Armar el detalle", "¿Hay que anotarlo en el historial?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay mails?": salidas(a("Filtrar los ya avisados"), a("Resultado de los envíos")),
  "¿Hay mails para mandar?": salidas(a("Mandar los mails"), a("Resultado de los envíos")),
  "¿Hay que anotar?": salidas(a("Anotar en la planilla"), a("Armar el detalle")),
  "¿Hay que anotarlo en el historial?": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Seguimiento de pedidos", nodos, connections);
