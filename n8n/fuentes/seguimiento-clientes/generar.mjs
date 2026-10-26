// Genera n8n/templates/seguimiento-clientes.json (la plantilla que usa la web).
// El código de los nodos Code vive en los .js de esta carpeta (y en ../tareas):
// se edita ahí, se prueba con probar.mjs y se regenera la plantilla con:
//   node n8n/fuentes/seguimiento-clientes/generar.mjs
//
// Recorrido: la web recibe el formulario (app/api/formularios) y llama al
// webhook → (si la empresa lo eligió) la IA analiza la consulta → se avisa al
// vendedor (primero: así el contacto nunca se pierde) → se guarda en la
// planilla de clientes → bienvenida al contacto → (si configuró la planilla de
// pendientes) se anota la tarea de responderle → Historial. Si la IA, la
// planilla o las tareas fallan, se sigue igual y el Historial lo cuenta.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, consulta, cred, cuerpoJson, datosTareas, enCadena, escribirPlantilla, google, mail, nodoHistorial,
  nodoIA, nodosTareas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "seguimiento-clientes.json");

const constructor = armador(aqui, {
  prefijoNodos: "4b8e1f27-6c3d-4a9b-9e2f",
  prefijoCondiciones: "8d2c5a19-1f4e-4b7c-a3d6",
  prefijoAsignaciones: "2e9a7c43-5b1d-4f8e-b6c2",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const contacto = (campo) => `$('Datos del contacto').first().json.${campo}`;
const sigueSiFalla = { onError: "continueErrorOutput" };
const planilla = (resto) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")}${resto} }}`;

const nodos = [
  nodo("Nuevo contacto", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    responseMode: "onReceived",
    options: {},
  }, { y: 100, webhookId: "%%automatizacion.id%%" }),
  datos(240, [
    ["planilla", "%%config.planillaClientes.id%%", "string"],
    ["gid", "%%config.planillaClientes.gid%%", "string"],
    ["emailVendedor", "%%config.emailVendedor%%", "string"],
    ["asunto", "%%config.asuntoBienvenida%%", "string"],
    ["texto", "%%config.textoBienvenida%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
    ["analizarIA", "%%config.analizarIA%%", "string"],
    ...datosTareas,
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Datos del contacto", 480, "datos-contacto.js"),
  si("¿Analizar con IA?", 720, "={{ $json.usarIA }}"),
  nodoIA(nodo, "Analizar la consulta con IA", 960, "pedidoIA", { y: -100 }),
  codigoNodo("Preparar el aviso", 1200, "preparar-aviso.js"),
  nodo("Avisar al vendedor", "n8n-nodes-base.gmail", 2.1, 1440,
    mail(`={{ ${config("emailVendedor")} }}`, "={{ $json.asuntoAviso }}", "={{ $json.aviso }}", {
      replyTo: `={{ ${contacto("email")} }}`,
    }),
    { ...reintentar, credentials: cred.gmail }),
  nodo("Leer la planilla de clientes", "n8n-nodes-base.httpRequest", 4.2, 1680,
    google("sheets", "GET", planilla(""), { ...consulta({ fields: "sheets.properties(sheetId,title)" }) }),
    { ...reintentar, ...sigueSiFalla, credentials: cred.sheets }),
  codigoNodo("Elegir la pestaña", 1920, "elegir-pestania.js"),
  nodo("Leer los encabezados", "n8n-nodes-base.httpRequest", 4.2, 2160,
    google("sheets", "GET", planilla(" + '/values/' + encodeURIComponent($json.hoja + '!1:1')")),
    { ...reintentar, ...sigueSiFalla, credentials: cred.sheets }),
  codigoNodo("Armar la fila", 2400, "armar-fila.js"),
  nodo("Guardar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 2640,
    google("sheets", "POST", planilla(" + '/values/' + encodeURIComponent($json.hoja + '!A1') + ':append'"), {
      // RAW: lo que escriban en el formulario se guarda como texto, nunca como fórmula.
      ...consulta({ valueInputOption: "RAW", insertDataOption: "INSERT_ROWS" }),
      ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
    }),
    { ...reintentar, ...sigueSiFalla, credentials: cred.sheets }),
  codigoNodo("La planilla falló", 2640, "planilla-fallo.js", false, { y: 300 }),
  nodo("Mandar la bienvenida", "n8n-nodes-base.gmail", 2.1, 2880,
    mail(`={{ ${contacto("email")} }}`, `={{ ${contacto("asuntoBienvenida")} }}`, `={{ ${contacto("bienvenida")} }}`, {
      senderName: `={{ ${config("empresa")} }}`,
    }),
    { ...reintentar, credentials: cred.gmail }),
  codigoNodo("Qué anotar", 3120, "que-anotar.js"),
);
const tareas = nodosTareas(constructor, { x: 3360, y: 100, despues: "Armar el detalle" });
nodos.push(...tareas.nodos, codigoNodo("Armar el detalle", 4800, "armar-detalle.js"), nodoHistorial(nodo, 5040));

const connections = { ...tareas.connections };
enCadena(connections, ["Nuevo contacto", "Datos de la configuración", "Datos del contacto", "¿Analizar con IA?"]);
enCadena(connections, ["Preparar el aviso", "Avisar al vendedor", "Leer la planilla de clientes"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no. Con «continueErrorOutput»: salida 0 = bien, salida 1 = error.
  "¿Analizar con IA?": salidas(a("Analizar la consulta con IA"), a("Preparar el aviso")),
  "Analizar la consulta con IA": salidas(a("Preparar el aviso"), a("Preparar el aviso")),
  "Leer la planilla de clientes": salidas(a("Elegir la pestaña"), a("La planilla falló")),
  "Elegir la pestaña": salidas(a("Leer los encabezados")),
  "Leer los encabezados": salidas(a("Armar la fila"), a("La planilla falló")),
  "Armar la fila": salidas(a("Guardar en la planilla")),
  "Guardar en la planilla": salidas(a("Mandar la bienvenida"), a("La planilla falló")),
  "La planilla falló": salidas(a("Mandar la bienvenida")),
  "Mandar la bienvenida": salidas(a("Qué anotar")),
  "Qué anotar": salidas(a("¿Anotar tareas?")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Seguimiento de clientes nuevos", nodos, connections);
