// Genera n8n/templates/reclamos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/reclamos/generar.mjs
//
// Recorrido (cada 15 minutos, o con «Probar ahora»): lee la planilla de
// reclamos → (si la empresa lo pidió) le pide a la web los reclamos de
// WhatsApp e Instagram → (si configuró la planilla de contactos) la lee →
// qué estados cambiaron, qué reclamos son nuevos y si toca el resumen del día
// → descarta lo ya hecho → un mail por aviso → a la planilla, en un solo
// pedido, lo que hay que anotar (los avisos solo si salieron, y los reclamos
// nuevos) → Historial (solo si pasó algo). Los nodos de mails y resultado son
// los de ../pedidos.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora,
  nodoHistorial, nodosPlanilla, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "reclamos.json");

const constructor = armador(aqui, {
  prefijoNodos: "3c8e1f57-6a2d-4b9c-e4f1",
  prefijoCondiciones: "a5d2f9b1-7e4c-4a3d-b8f6",
  prefijoAsignaciones: "e1b6c4a9-2d7f-4c5e-a3b8",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Cada 15 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 15 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaReclamos.id%%", "string"],
    ["gid", "%%config.planillaReclamos.gid%%", "string"],
    ["traerMensajes", "%%config.traerMensajes%%", "string"],
    ["contactos", "%%config.planillaContactos.id%%", "string"],
    ["contactosGid", "%%config.planillaContactos.gid%%", "string"],
    ["avisarCliente", "%%config.avisarCliente%%", "string"],
    ["diasRespuesta", "%%config.diasRespuesta%%", "number"],
    ["hora", "%%config.hora.numero%%", "number"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, { x: 480, leer: "Leer la planilla de reclamos", datos: "Leer los reclamos" }),
  si("¿Traer los de WhatsApp e Instagram?", 1200, `={{ ${config("traerMensajes")} === 'si' }}`),
  nodo("Reclamos por mensajes", "n8n-nodes-base.httpRequest", 4.2, 1440,
    alWeb("%%motor.reclamosUrl%%", { automatizacion_id: "%%automatizacion.id%%" }),
    { ...reintentar, y: 0 }),
  si("¿Leer los contactos?", 1680, `={{ Boolean(${config("contactos")}) }}`),
  // La planilla del formulario (Seguimiento de clientes nuevos): si falla, se sigue y el Historial lo cuenta.
  nodo("Leer los contactos", "n8n-nodes-base.httpRequest", 4.2, 1920,
    google("sheets", "GET", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("contactos")} }}`, {
      ...consulta({
        includeGridData: "true",
        fields: "sheets(properties(sheetId,title),data(rowData(values(formattedValue,effectiveValue))))",
      }),
    }),
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 0 }),
  codigoNodo("Qué hacer", 2160, "que-hacer.js"),
  si("¿Hay algo para hacer?", 2400, "={{ $json.ids !== '' }}"),
  nodo("Filtrar los ya hechos", "n8n-nodes-base.httpRequest", 4.2, 2640,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('Qué hacer').first().json.ids }}" }),
    { ...reintentar, y: 0 }),
  codigoNodo("Un mail por aviso", 2880, "../pedidos/un-mail-por-aviso.js", false, { y: 0 }),
  si("¿Hay mails para mandar?", 3120, "={{ !$json.nada }}", { y: 0 }),
  nodo("Mandar los mails", "n8n-nodes-base.gmail", 2.1, 3360,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta en la vuelta siguiente).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -100 }),
  codigoNodo("Resultado de los envíos", 3600, "../pedidos/resultado-envios.js"),
  codigoNodo("Juntar los cambios", 3840, "juntar-cambios.js"),
  si("¿Hay que anotar?", 4080, "={{ $json.hayQueAnotar }}"),
  nodo("Anotar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 4320,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
    }),
    // Si falla, el Historial lo dice; los mails que salieron no se repiten (tienen su clave) y los reclamos nuevos se vuelven a sumar.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 0 }),
  codigoNodo("Armar el detalle", 4560, "armar-detalle.js"),
  si("¿Hay que anotarlo en el historial?", 4800, "={{ $json.registrar }}"),
  nodoHistorial(nodo, 5040, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada 15 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de reclamos", "Elegir la pestaña", "Leer los reclamos", "¿Traer los de WhatsApp e Instagram?",
]);
enCadena(connections, ["Filtrar los ya hechos", "Un mail por aviso", "¿Hay mails para mandar?"]);
enCadena(connections, ["Mandar los mails", "Resultado de los envíos", "Juntar los cambios", "¿Hay que anotar?"]);
enCadena(connections, ["Anotar en la planilla", "Armar el detalle", "¿Hay que anotarlo en el historial?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Traer los de WhatsApp e Instagram?": salidas(a("Reclamos por mensajes"), a("¿Leer los contactos?")),
  "Reclamos por mensajes": salidas(a("¿Leer los contactos?")),
  "¿Leer los contactos?": salidas(a("Leer los contactos"), a("Qué hacer")),
  "Leer los contactos": salidas(a("Qué hacer")),
  "Qué hacer": salidas(a("¿Hay algo para hacer?")),
  "¿Hay algo para hacer?": salidas(a("Filtrar los ya hechos"), a("Resultado de los envíos")),
  "¿Hay mails para mandar?": salidas(a("Mandar los mails"), a("Resultado de los envíos")),
  "¿Hay que anotar?": salidas(a("Anotar en la planilla"), a("Armar el detalle")),
  "¿Hay que anotarlo en el historial?": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Reclamos de clientes", nodos, connections);
