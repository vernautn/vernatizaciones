// Genera n8n/templates/vencimientos-documentos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/vencimientos-documentos/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de documentos →
// qué vence (o qué capacitación se acerca) → descarta lo ya avisado → un mail
// por persona (la empresa ve todo; cada persona, lo suyo) → Historial. Solo
// lee la planilla: no escribe nada en ella.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, cred, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial, nodosPlanilla, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "vencimientos-documentos.json");

const constructor = armador(aqui, {
  prefijoNodos: "2e7b9d4a-6c1f-4a8e-b3d7",
  prefijoCondiciones: "c5a1e8f3-9b4d-4c7a-a6e1",
  prefijoAsignaciones: "7d3f6b2e-8a5c-4e9d-b1f4",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaDocumentos.id%%", "string"],
    ["gid", "%%config.planillaDocumentos.gid%%", "string"],
    ["diasAntes", "%%config.diasAntes%%", "number"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, { x: 480, leer: "Leer la planilla de documentos", datos: "Leer los documentos" }),
  codigoNodo("Qué vence", 1200, "que-vence.js"),
  si("¿Hay algo para avisar?", 1440, "={{ $json.ids !== '' }}"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1680,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    { ...reintentar, y: 0 }),
  codigoNodo("Un mail por persona", 1920, "un-mail-por-persona.js", false, { y: 0 }),
  si("¿Hay mails para mandar?", 2160, "={{ !$json.nada }}", { y: 0 }),
  nodo("Mandar los avisos", "n8n-nodes-base.gmail", 2.1, 2400,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta mañana).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 0 }),
  codigoNodo("Armar el detalle", 2640, "armar-detalle.js"),
  nodoHistorial(nodo, 2880, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de documentos", "Elegir la pestaña", "Leer los documentos", "Qué vence", "¿Hay algo para avisar?",
]);
enCadena(connections, ["Filtrar los ya avisados", "Un mail por persona", "¿Hay mails para mandar?"]);
enCadena(connections, ["Mandar los avisos", "Armar el detalle", "Registrar en el historial"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay algo para avisar?": salidas(a("Filtrar los ya avisados"), a("Armar el detalle")),
  "¿Hay mails para mandar?": salidas(a("Mandar los avisos"), a("Armar el detalle")),
});

escribirPlantilla(destino, "Vencimientos de documentos y capacitaciones", nodos, connections);
