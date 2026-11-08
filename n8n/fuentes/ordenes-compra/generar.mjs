// Genera n8n/templates/ordenes-compra.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (los mails, con los nodos de
// ../pedidos): se prueba con probar.mjs y se regenera con:
//   node n8n/fuentes/ordenes-compra/generar.mjs
//
// Recorrido (cada 30 minutos, o con «Probar ahora»): lee el stock, las
// órdenes y, si hay, las ventas → borradores del día, órdenes para mandar y
// órdenes atrasadas → descarta los mails ya mandados → un mail por orden
// (y tus avisos) → a la planilla de órdenes, en un solo pedido → Historial
// (solo si pasó algo).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora, nodoHistorial,
  nodoLeerPlanillas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "ordenes-compra.json");

const constructor = armador(aqui, {
  prefijoNodos: "2e8c5a71-4d9b-4f3e-c7a1",
  prefijoCondiciones: "a6f3d8b2-7c1e-4b5a-9d4f",
  prefijoAsignaciones: "f9c2b7e4-3a6d-4c8f-b1e5",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Cada 30 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 30 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planillaStock", "%%config.planillaStock.id%%", "string"],
    ["gidStock", "%%config.planillaStock.gid%%", "string"],
    ["planillaOrdenes", "%%config.planillaOrdenes.id%%", "string"],
    ["gidOrdenes", "%%config.planillaOrdenes.gid%%", "string"],
    ["planillaVentas", "%%config.planillaVentas.id%%", "string"],
    ["gidVentas", "%%config.planillaVentas.gid%%", "string"],
    ["diasEntrega", "%%config.diasEntrega%%", "number"],
    ["diasCobertura", "%%config.diasCobertura%%", "number"],
    ["hora", "%%config.hora.numero%%", "number"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("Qué hacer", 960, "que-hacer.js"),
  si("¿Hay mails?", 1200, "={{ $json.ids !== '' }}"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1440,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('Qué hacer').first().json.ids }}" }),
    { ...reintentar, y: 0 }),
  codigoNodo("Un mail por aviso", 1680, "../pedidos/un-mail-por-aviso.js", false, { y: 0 }),
  si("¿Hay mails para mandar?", 1920, "={{ !$json.nada }}", { y: 0 }),
  nodo("Mandar los mails", "n8n-nodes-base.gmail", 2.1, 2160,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta en la vuelta siguiente).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -100 }),
  codigoNodo("Resultado de los envíos", 2400, "../pedidos/resultado-envios.js"),
  codigoNodo("Juntar los cambios", 2640, "juntar-cambios.js"),
  si("¿Hay que anotar?", 2880, "={{ $json.hayQueAnotar }}"),
  nodo("Anotar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 3120,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planillaOrdenes")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
    }),
    // Si falla, el Historial lo dice; los mails que salieron no se repiten (tienen su clave).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 0 }),
  codigoNodo("Armar el detalle", 3360, "armar-detalle.js"),
  si("¿Hay que anotarlo en el historial?", 3600, "={{ $json.registrar }}"),
  nodoHistorial(nodo, 3840, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada 30 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "Qué hacer", "¿Hay mails?"]);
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

escribirPlantilla(destino, "Órdenes de compra a proveedores", nodos, connections);
