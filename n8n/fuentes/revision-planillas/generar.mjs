// Genera n8n/templates/revision-planillas.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/revision-planillas/generar.mjs
//
// Recorrido: todos los días a la hora elegida le pide a la web las planillas
// que usan las automatizaciones (/api/n8n/planillas) → abre cada una y lee los
// títulos de sus pestañas → si alguna no se puede abrir, perdió la pestaña del
// link o no tiene ninguna columna de las que esperamos, un mail → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora, nodoHistorial,
  reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "revision-planillas.json");

const constructor = armador(aqui, {
  prefijoNodos: "5c9d3e72-1a4b-4e8f-9d6a",
  prefijoCondiciones: "c3a7e1b5-2d9f-4c4a-b8e6",
  prefijoAsignaciones: "9e4b6a28-7f3c-4d1b-a2c5",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
// Si una planilla falla, se sigue con las demás: el error queda en su item.
const seguir = { ...reintentar, credentials: cred.sheets, onError: "continueRegularOutput" };

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  nodo("Planillas a revisar", "n8n-nodes-base.httpRequest", 4.2, 480,
    alWeb("%%motor.planillasUrl%%", { automatizacion_id: "%%automatizacion.id%%" }), reintentar),
  si("¿Hay planillas para revisar?", 720, "={{ ($json.planillas ?? []).some((p) => p.usos.some((u) => !u.pausada)) }}"),
  codigoNodo("Una por planilla", 960, "una-por-planilla.js"),
  nodo("Abrir la planilla", "n8n-nodes-base.httpRequest", 4.2, 1200,
    google("sheets", "GET", "={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + $json.id }}", {
      ...consulta({ fields: "properties.title,sheets.properties(sheetId,title)" }),
    }), seguir),
  codigoNodo("Elegir las pestañas", 1440, "elegir-pestanias.js"),
  nodo("Leer los títulos", "n8n-nodes-base.httpRequest", 4.2, 1680,
    google("sheets", "GET",
      "={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + $json.id + '/values:batchGet?' + $json.rangos.map((r) => 'ranges=' + encodeURIComponent(r)).join('&') }}"),
    seguir),
  codigoNodo("Revisar", 1920, "revisar.js"),
  si("¿Hay problemas?", 2160, "={{ $json.cantidad > 0 }}"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 2400,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail, y: 0 }),
  codigoNodo("Armar el detalle", 2640, "armar-detalle.js"),
  nodoHistorial(nodo, 2880),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Planillas a revisar", "¿Hay planillas para revisar?"]);
enCadena(connections, ["Una por planilla", "Abrir la planilla", "Elegir las pestañas", "Leer los títulos", "Revisar", "¿Hay problemas?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay planillas para revisar?": salidas(a("Una por planilla"), a("Armar el detalle")),
  "¿Hay problemas?": salidas(a("Avisarte"), a("Armar el detalle")),
  "Avisarte": salidas(a("Armar el detalle")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Revisión de tus planillas", nodos, connections);
