// Genera n8n/templates/consultas-sin-compra.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (y en ../tareas): se prueba con
// probar.mjs y se regenera con:
//   node n8n/fuentes/consultas-sin-compra/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de contactos (la
// del Seguimiento de clientes nuevos) y la de ventas → quienes consultaron hace
// «días» o más y no compraron → descarta a los ya avisados → te manda la lista
// → si cargaste un mensaje, le escribe a cada uno → (si configuraste la
// planilla de pendientes) anota una tarea por persona → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, datosTareas, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial,
  nodoLeerPlanillas, nodoPedirBajas, nodosTareas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "consultas-sin-compra.json");

const constructor = armador(aqui, {
  prefijoNodos: "6e2a9d41-8c3f-4b5e-a7d2",
  prefijoCondiciones: "b5d8f2c7-3a1e-4f9b-8c6d",
  prefijoAsignaciones: "3c7e1a95-2d4b-4e8f-9a1c",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const nuevos = (campo) => `$('Los nuevos').first().json.${campo}`;

const nodos = [
  nodo("Todos los días", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planillaContactos", "%%config.planillaContactos.id%%", "string"],
    ["gidContactos", "%%config.planillaContactos.gid%%", "string"],
    ["planillaVentas", "%%config.planillaVentas.id%%", "string"],
    ["gidVentas", "%%config.planillaVentas.gid%%", "string"],
    ["dias", "%%config.dias%%", "number"],
    ["emailVendedor", "%%config.emailVendedor%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
    ...datosTareas,
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("A quiénes seguir", 960, "a-quienes-seguir.js"),
  si("¿Hay a quién seguir?", 1200, "={{ $json.candidatos.length > 0 }}"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1440,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    { ...reintentar, y: 0 }),
  codigoNodo("Los nuevos", 1680, "los-nuevos.js", false, { y: 0 }),
  si("¿Hay nuevos?", 1920, "={{ $json.nuevos.length > 0 }}", { y: 0 }),
  nodo("Avisar al vendedor", "n8n-nodes-base.gmail", 2.1, 2160,
    mail(`={{ ${config("emailVendedor")} }}`, `={{ ${nuevos("aviso.asunto")} }}`, `={{ ${nuevos("aviso.texto")} }}`),
    { ...reintentar, credentials: cred.gmail, y: -100 }),
  si("¿Escribirles?", 2400, `={{ ${nuevos("mails.length")} > 0 }}`, { y: -100 }),
  // Mails promocionales: el link de baja de cada uno y sin los que se dieron de baja.
  nodoPedirBajas(nodo, 2520, `${nuevos("mails")}.map((m) => m.para)`, { y: -350 }),
  codigoNodo("Un mail por cliente", 2640, "un-mail-por-cliente.js", false, { y: -200 }),
  si("¿Quedan mails?", 2760, "={{ !$json.nada }}", { y: -200 }),
  nodo("Mandar los mails", "n8n-nodes-base.gmail", 2.1, 2880,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (el Historial lo cuenta).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -200 }),
  codigoNodo("Qué anotar", 3120, "que-anotar.js", false, { y: -100 }),
);
const tareas = nodosTareas(constructor, { x: 3360, y: -100, despues: "Armar el detalle" });
nodos.push(
  ...tareas.nodos,
  codigoNodo("Armar el detalle", 4800, "armar-detalle.js"),
  nodoHistorial(nodo, 5040, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Todos los días": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
  ...tareas.connections,
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "A quiénes seguir"]);
enCadena(connections, ["Filtrar los ya avisados", "Los nuevos"]);
enCadena(connections, ["Pedir las bajas", "Un mail por cliente", "¿Quedan mails?"]);
enCadena(connections, ["Mandar los mails", "Qué anotar"]);
Object.assign(connections, {
  "A quiénes seguir": salidas(a("¿Hay a quién seguir?")),
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay a quién seguir?": salidas(a("Filtrar los ya avisados"), a("Armar el detalle")),
  "Los nuevos": salidas(a("¿Hay nuevos?")),
  "¿Hay nuevos?": salidas(a("Avisar al vendedor"), a("Armar el detalle")),
  "Avisar al vendedor": salidas(a("¿Escribirles?")),
  "¿Escribirles?": salidas(a("Pedir las bajas"), a("Qué anotar")),
  // Si todos se dieron de baja, no hay mails pero se sigue (tareas e Historial).
  "¿Quedan mails?": salidas(a("Mandar los mails"), a("Qué anotar")),
  "Qué anotar": salidas(a("¿Anotar tareas?")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Consultas que no terminaron en compra", nodos, connections);
