// Genera n8n/templates/contenido-redes.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/contenido-redes/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de publicaciones
// (y la de productos, si está) → qué hacer → le pregunta a la web qué ya se
// hizo → la primera vuelta de la semana, la IA propone publicaciones y quedan
// en «Borrador» → un mail para vos con las ideas y, si hay publicaciones
// «Aprobada» para hoy, el recordatorio listo para copiar → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora, nodoHistorial,
  nodoIA, nodoLeerPlanillas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "contenido-redes.json");

const constructor = armador(aqui, {
  prefijoNodos: "6c1e9b38-4d2a-4f7c-a5e8",
  prefijoCondiciones: "e3a8d5f1-2b6c-4a9e-c7d4",
  prefijoAsignaciones: "c5f2a9d6-1e8b-4c3a-d9b7",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const plan = (campo) => `$('Qué hacer').first().json.${campo}`;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaPublicaciones.id%%", "string"],
    ["gid", "%%config.planillaPublicaciones.gid%%", "string"],
    ["productos", "%%config.planillaProductos.id%%", "string"],
    ["productosGid", "%%config.planillaProductos.gid%%", "string"],
    ["infoNegocio", "%%config.infoNegocio%%", "string"],
    ["redes", "%%config.redes%%", "string"],
    ["cantidad", "%%config.cantidad%%", "number"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("Qué hacer", 960, "que-hacer.js"),
  si("¿Hay algo que revisar?", 1200, "={{ $json.ids !== '' }}"),
  nodo("Filtrar los ya hechos", "n8n-nodes-base.httpRequest", 4.2, 1440,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: `={{ ${plan("ids")} }}` }),
    { ...reintentar, y: 0 }),
  si("¿Armar las ideas de la semana?", 1680,
    `={{ Boolean(${plan("pedidoIA")}) && ($json.nuevas ?? []).includes(${plan("claveBorradores")}) }}`, { y: 0 }),
  codigoNodo("Pedido a la IA", 1920, "pedido-a-la-ia.js", false, { y: -100 }),
  // Si la IA falla, no se anota nada y se vuelve a pedir mañana.
  nodoIA(nodo, "Armar las ideas con IA", 2160, "pedidoIA", { onError: "continueRegularOutput", y: -100 }),
  codigoNodo("Leer las ideas", 2400, "leer-las-ideas.js", false, { y: -100 }),
  si("¿Hay ideas?", 2640, "={{ $json.hayIdeas }}", { y: -100 }),
  nodo("Anotar las ideas", "n8n-nodes-base.httpRequest", 4.2, 2880,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
    }),
    // Si falla, el Historial lo dice y se vuelve a intentar mañana.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: -100 }),
  codigoNodo("Mails", 3120, "mails.js"),
  si("¿Hay mails?", 3360, "={{ !$json.nada }}"),
  nodo("Mandar los mails", "n8n-nodes-base.gmail", 2.1, 3600,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 0 }),
  codigoNodo("Armar el detalle", 3840, "armar-detalle.js"),
  si("¿Hay que anotarlo en el historial?", 4080, "={{ $json.registrar }}"),
  nodoHistorial(nodo, 4320, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "Qué hacer", "¿Hay algo que revisar?"]);
enCadena(connections, ["Filtrar los ya hechos", "¿Armar las ideas de la semana?"]);
enCadena(connections, ["Pedido a la IA", "Armar las ideas con IA", "Leer las ideas", "¿Hay ideas?"]);
enCadena(connections, ["Anotar las ideas", "Mails", "¿Hay mails?"]);
enCadena(connections, ["Mandar los mails", "Armar el detalle", "¿Hay que anotarlo en el historial?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay algo que revisar?": salidas(a("Filtrar los ya hechos"), a("Mails")),
  "¿Armar las ideas de la semana?": salidas(a("Pedido a la IA"), a("Mails")),
  "¿Hay ideas?": salidas(a("Anotar las ideas"), a("Mails")),
  "¿Hay mails?": salidas(a("Mandar los mails"), a("Armar el detalle")),
  "¿Hay que anotarlo en el historial?": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Contenido para redes con IA", nodos, connections);
