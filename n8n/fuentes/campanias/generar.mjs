// Genera n8n/templates/campanias.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/campanias/generar.mjs
//
// Recorrido (cada 15 minutos, o con «Probar ahora»): lee la planilla de
// campañas y la lista de clientes → qué hacer (pruebas, la campaña que se
// está enviando, borradores con IA) → le pregunta a la web, de a 450, a
// quiénes todavía no les llegó → elige los de esta vuelta (con el tope por
// vuelta y por día) → pide los links de baja (y quiénes se dieron de baja)
// → un mail por persona → borradores con IA → a la planilla, en un solo
// pedido, el avance → Historial (solo si pasó algo; las claves de lo que
// salió, así no se repite).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora, nodoHistorial,
  nodoIA, nodoLeerPlanillas, nodoPedirBajas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "campanias.json");

const constructor = armador(aqui, {
  prefijoNodos: "8e2b5d71-3c9a-4f6e-b1d4",
  prefijoCondiciones: "d4a7f2c8-6b1e-4d9a-a3f5",
  prefijoAsignaciones: "b9c3e6a1-7f4d-4b2e-c8a6",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Cada 15 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 15 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaCampanias.id%%", "string"],
    ["gid", "%%config.planillaCampanias.gid%%", "string"],
    ["clientes", "%%config.planillaClientes.id%%", "string"],
    ["clientesGid", "%%config.planillaClientes.gid%%", "string"],
    ["porVuelta", "%%config.porVuelta%%", "number"],
    ["porDia", "%%config.porDia%%", "number"],
    ["emailPrueba", "%%config.emailPrueba%%", "string"],
    ["infoNegocio", "%%config.infoNegocio%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("Qué hacer", 960, "que-hacer.js"),
  si("¿Hay algo para mandar?", 1200, "={{ $json.lotes.length > 0 }}"),
  codigoNodo("Claves a revisar", 1440, "claves-a-revisar.js", false, { y: 0 }),
  // Una consulta por cada 450 claves (corre una vez por item).
  nodo("Filtrar los ya hechos", "n8n-nodes-base.httpRequest", 4.2, 1680,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.claves }}" }),
    { ...reintentar, y: 0 }),
  codigoNodo("Elegir los de esta vuelta", 1920, "elegir-los-de-esta-vuelta.js", false, { y: 0 }),
  // Mails promocionales: el link de baja de cada uno y quiénes se dieron de baja.
  nodoPedirBajas(nodo, 2160, "$json.lote.map((d) => d.mail)", { y: 0 }),
  codigoNodo("Mails de esta vuelta", 2400, "mails-de-esta-vuelta.js", false, { y: 0 }),
  si("¿Hay mails?", 2640, "={{ !$json.nada }}", { y: 0 }),
  nodo("Mandar los mails", "n8n-nodes-base.gmail", 2.1, 2880,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta en la vuelta siguiente).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -100 }),
  si("¿Hay borradores?", 3120, "={{ $('Qué hacer').first().json.borradores.length > 0 }}"),
  codigoNodo("Pedir los borradores", 3360, "pedir-borradores.js", false, { y: 300 }),
  // Si la IA falla, la campaña igual queda en «Revisar» con el motivo (items emparejados por índice).
  nodoIA(nodo, "Armar con IA", 3600, "pedidoIA", { onError: "continueRegularOutput", y: 300 }),
  codigoNodo("Juntar los cambios", 3840, "juntar-cambios.js"),
  si("¿Hay que anotar?", 4080, "={{ $json.hayQueAnotar }}"),
  nodo("Anotar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 4320,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
    }),
    // Si falla, el Historial lo dice; lo que salió no se repite (tiene su clave).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 0 }),
  codigoNodo("Armar el detalle", 4560, "armar-detalle.js"),
  si("¿Hay que anotarlo en el historial?", 4800, "={{ $json.registrar }}"),
  nodoHistorial(nodo, 5040, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada 15 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "Qué hacer", "¿Hay algo para mandar?"]);
enCadena(connections, ["Claves a revisar", "Filtrar los ya hechos", "Elegir los de esta vuelta", "Pedir las bajas", "Mails de esta vuelta", "¿Hay mails?"]);
enCadena(connections, ["Mandar los mails", "¿Hay borradores?"]);
enCadena(connections, ["Pedir los borradores", "Armar con IA", "Juntar los cambios", "¿Hay que anotar?"]);
enCadena(connections, ["Anotar en la planilla", "Armar el detalle", "¿Hay que anotarlo en el historial?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay algo para mandar?": salidas(a("Claves a revisar"), a("¿Hay borradores?")),
  "¿Hay mails?": salidas(a("Mandar los mails"), a("¿Hay borradores?")),
  "¿Hay borradores?": salidas(a("Pedir los borradores"), a("Juntar los cambios")),
  "¿Hay que anotar?": salidas(a("Anotar en la planilla"), a("Armar el detalle")),
  "¿Hay que anotarlo en el historial?": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Campañas por mail", nodos, connections);
