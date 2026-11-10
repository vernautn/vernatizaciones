// Genera n8n/templates/equipo.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (y en ../tareas): se prueba con
// probar.mjs y se regenera con:
//   node n8n/fuentes/equipo/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla del equipo (y
// las de ausencias y pendientes, si las elegiste) → quién entra, quién se va y
// quién va a faltar → descarta lo ya avisado → anota los pasos de cada
// ingreso y egreso como tareas → un mail para vos con las novedades → el mail
// de bienvenida para quien entra (si lo escribiste) → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, datosTareas, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial, nodoLeerPlanillas,
  nodosTareas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "equipo.json");

const constructor = armador(aqui, {
  prefijoNodos: "4b9d2f7c-8e3a-4d6b-9c1e",
  prefijoCondiciones: "e7c3a9d1-4f8b-4a2e-b6d9",
  prefijoAsignaciones: "b2f8d4a7-1c6e-4b3f-8a5d",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["equipo", "%%config.planillaEquipo.id%%", "string"],
    ["equipoGid", "%%config.planillaEquipo.gid%%", "string"],
    ["ausencias", "%%config.planillaAusencias.id%%", "string"],
    ["ausenciasGid", "%%config.planillaAusencias.gid%%", "string"],
    ...datosTareas,
    ["pasosIngreso", "%%config.pasosIngreso%%", "string"],
    ["pasosEgreso", "%%config.pasosEgreso%%", "string"],
    ["bienvenida", "%%config.bienvenida%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("Qué pasa", 960, "que-pasa.js"),
  si("¿Hay novedades?", 1200, "={{ $json.ids !== '' }}"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1440,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    { ...reintentar, y: 0 }),
  codigoNodo("Qué anotar", 1680, "que-anotar.js", false, { y: 0 }),
);
// Los pasos de cada ingreso y egreso, como tareas en la planilla de pendientes (si la elegiste).
const tareas = nodosTareas(constructor, { x: 1920, y: 0, despues: "Armar el aviso" });
nodos.push(
  ...tareas.nodos,
  codigoNodo("Armar el aviso", 3360, "armar-aviso.js", false, { y: 0 }),
  si("¿Hay algo para avisar?", 3600, "={{ !$json.nada }}", { y: 0 }),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 3840,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla, las claves no se marcan: mañana se vuelve a avisar.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -100 }),
  codigoNodo("Bienvenidas", 4080, "bienvenidas.js", false, { y: 0 }),
  si("¿Hay bienvenidas?", 4320, "={{ !$json.nada }}", { y: 0 }),
  nodo("Mandar las bienvenidas", "n8n-nodes-base.gmail", 2.1, 4560,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -100 }),
  codigoNodo("Armar el detalle", 4800, "armar-detalle.js"),
  nodoHistorial(nodo, 5040, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
  ...tareas.connections,
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "Qué pasa", "¿Hay novedades?"]);
enCadena(connections, ["Filtrar los ya avisados", "Qué anotar", "¿Anotar tareas?"]);
enCadena(connections, ["Armar el aviso", "¿Hay algo para avisar?"]);
enCadena(connections, ["Bienvenidas", "¿Hay bienvenidas?"]);
enCadena(connections, ["Mandar las bienvenidas", "Armar el detalle", "Registrar en el historial"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay novedades?": salidas(a("Filtrar los ya avisados"), a("Armar el detalle")),
  "¿Hay algo para avisar?": salidas(a("Avisarte"), a("Bienvenidas")),
  "Avisarte": salidas(a("Bienvenidas")),
  "¿Hay bienvenidas?": salidas(a("Mandar las bienvenidas"), a("Armar el detalle")),
});

escribirPlantilla(destino, "Equipo: ingresos, egresos y ausencias", nodos, connections);
