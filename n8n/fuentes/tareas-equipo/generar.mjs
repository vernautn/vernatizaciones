// Genera n8n/templates/tareas-equipo.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/tareas-equipo/generar.mjs
//
// Recorrido: cada 30 minutos lee la planilla de pendientes (y la del equipo,
// si la elegiste) → reparte las tareas sin responsable según tus reglas (lo
// anota en la planilla) → descarta lo ya avisado → un mail por persona con sus
// tareas nuevas y, una vez por día, el resumen (a cada uno lo suyo; a vos, las
// vencidas) → Historial (solo si pasó algo).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora, nodoHistorial,
  nodoLeerPlanillas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "tareas-equipo.json");

const constructor = armador(aqui, {
  prefijoNodos: "8f2c5a9e-3d7b-4c1f-a6e4",
  prefijoCondiciones: "d4b7e2a6-5c9f-4d3a-8b1e",
  prefijoAsignaciones: "a1e6c3f8-7b2d-4f9a-c5d3",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Cada 30 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 30 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["pendientes", "%%config.planillaPendientes.id%%", "string"],
    ["pendientesGid", "%%config.planillaPendientes.gid%%", "string"],
    ["equipo", "%%config.planillaEquipo.id%%", "string"],
    ["equipoGid", "%%config.planillaEquipo.gid%%", "string"],
    ["reglas", "%%config.reglas%%", "string"],
    ["responsablePorDefecto", "%%config.responsablePorDefecto%%", "string"],
    ["hora", "%%config.hora.numero%%", "number"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("Qué hacer", 960, "que-hacer.js"),
  si("¿Hay que repartir?", 1200, "={{ $json.hayQueAnotar }}"),
  nodo("Anotar los responsables", "n8n-nodes-base.httpRequest", 4.2, 1440,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("pendientes")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson("={{ JSON.stringify($('Qué hacer').first().json.cuerpo) }}"),
    }),
    // Si falla, el Historial lo dice y se vuelve a intentar en la próxima vuelta (los avisos salen igual).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 300 }),
  si("¿Hay a quién avisarle?", 1680, "={{ $('Qué hacer').first().json.ids !== '' }}"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1920,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('Qué hacer').first().json.ids }}" }),
    { ...reintentar, y: 300 }),
  codigoNodo("Un mail por persona", 2160, "un-mail-por-persona.js", false, { y: 300 }),
  si("¿Hay mails para mandar?", 2400, "={{ !$json.nada }}", { y: 300 }),
  nodo("Mandar los avisos", "n8n-nodes-base.gmail", 2.1, 2640,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta en la próxima vuelta).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 300 }),
  codigoNodo("Armar el detalle", 2880, "armar-detalle.js"),
  si("¿Hay que anotarlo en el historial?", 3120, "={{ $json.registrar }}"),
  nodoHistorial(nodo, 3360, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada 30 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "Qué hacer", "¿Hay que repartir?"]);
enCadena(connections, ["Filtrar los ya avisados", "Un mail por persona", "¿Hay mails para mandar?"]);
enCadena(connections, ["Mandar los avisos", "Armar el detalle", "¿Hay que anotarlo en el historial?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay que repartir?": salidas(a("Anotar los responsables"), a("¿Hay a quién avisarle?")),
  "Anotar los responsables": salidas(a("¿Hay a quién avisarle?")),
  "¿Hay a quién avisarle?": salidas(a("Filtrar los ya avisados"), a("Armar el detalle")),
  "¿Hay mails para mandar?": salidas(a("Mandar los avisos"), a("Armar el detalle")),
  "¿Hay que anotarlo en el historial?": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Tareas del equipo", nodos, connections);
