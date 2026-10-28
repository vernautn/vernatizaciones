// Genera n8n/templates/reserva-turnos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (la pestaña se elige con el de
// ../recordatorio-turnos, la misma planilla): se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/reserva-turnos/generar.mjs
//
// La página de reservas (app/reservar, app/api/reservas) llama al webhook y
// espera la respuesta. Siempre: lee la planilla de turnos y tu Google Calendar
// → horarios ocupados entre «desde» y «hasta». Si solo pide horarios, se los
// devuelve (los libres los calcula la web con tu horario de atención). Si es
// una reserva: revisa que siga libre → la anota en la planilla → la agenda en
// tu calendario → responde «reservado» → confirmación al cliente → aviso para
// vos → Historial. Si el calendario o los mails fallan, el turno igual queda.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, consulta, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoHistorial,
  nodosPlanilla, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "reserva-turnos.json");

const constructor = armador(aqui, {
  prefijoNodos: "7e3b9d14-2a6f-4c8e-b5d1",
  prefijoCondiciones: "c4f8a2e6-9d3b-4e7a-8f1c",
  prefijoAsignaciones: "9a1d6e38-4c7b-4f2e-a6d9",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const pedido = (campo) => `$('Pedido de reserva').first().json.body.${campo}`;
const revisado = (campo) => `$('Revisar el turno').first().json.${campo}`;
const sigue = { onError: "continueRegularOutput" };
const EVENTOS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

/** Le contesta a la web, que está esperando (el webhook responde con estos nodos). */
const responder = (name, x, cuerpo, extra = {}) =>
  nodo(name, "n8n-nodes-base.respondToWebhook", 1.1, x, {
    respondWith: "json",
    responseBody: `={{ JSON.stringify(${cuerpo}) }}`,
    options: {},
  }, extra);

const nodos = [
  nodo("Pedido de reserva", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    responseMode: "responseNode",
    options: {},
  }, { y: 100, webhookId: "%%automatizacion.id%%" }),
  datos(240, [
    ["planilla", "%%config.planillaTurnos.id%%", "string"],
    ["gid", "%%config.planillaTurnos.gid%%", "string"],
    ["duracion", "%%config.duracion%%", "number"],
    ["emailAviso", "%%config.emailAviso.lista%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, {
    x: 480,
    leer: "Leer la planilla de turnos",
    datos: "Leer los turnos",
    pestania: "../recordatorio-turnos/elegir-pestania.js",
  }),
  nodo("Leer tu calendario", "n8n-nodes-base.httpRequest", 4.2, 1200,
    google("calendar", "GET", EVENTOS, {
      ...consulta({
        timeMin: `={{ ${pedido("desde")} }}`,
        timeMax: `={{ ${pedido("hasta")} }}`,
        singleEvents: "true",
        maxResults: "2500",
        fields: "items(status,transparency,start,end)",
      }),
    }),
    { ...reintentar, credentials: cred.calendar }),
  codigoNodo("Horarios ocupados", 1440, "horarios-ocupados.js"),
  si("¿Es una reserva?", 1680, "={{ $json.accion === 'reservar' }}"),
  responder("Responder los horarios", 1920, "{ ok: true, ocupados: $json.ocupados }", { y: 300 }),
  codigoNodo("Revisar el turno", 1920, "revisar-turno.js", false, { y: 0 }),
  si("¿Está libre?", 2160, "={{ $json.libre }}", { y: 0 }),
  responder("Responder: ocupado", 2400, "{ ok: false, motivo: 'ocupado' }", { y: 200 }),
);
fila(-100);
nodos.push(
  nodo("Anotar el turno", "n8n-nodes-base.httpRequest", 4.2, 2400,
    google("sheets", "POST",
      `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values/' + encodeURIComponent($json.hoja + '!A1') + ':append' }}`, {
        // USER_ENTERED: la fecha y la hora quedan como fecha y hora (los textos van sin fórmulas, ver revisar-turno.js).
        ...consulta({ valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS" }),
        ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
      }),
    { ...reintentar, credentials: cred.sheets }),
  nodo("Agendar en tu calendario", "n8n-nodes-base.httpRequest", 4.2, 2640,
    google("calendar", "POST", EVENTOS, { ...cuerpoJson(`={{ JSON.stringify(${revisado("evento")}) }}`) }),
    // Si falla, el turno igual quedó en la planilla (y ocupa ese horario): se sigue y se avisa.
    { ...reintentar, ...sigue, credentials: cred.calendar }),
  responder("Responder: reservado", 2880, "{ ok: true, calendario: !$('Agendar en tu calendario').first().json.error }"),
  nodo("Confirmar al cliente", "n8n-nodes-base.gmail", 2.1, 3120,
    mail(`={{ ${revisado("confirmacion.para")} }}`, `={{ ${revisado("confirmacion.asunto")} }}`, `={{ ${revisado("confirmacion.texto")} }}`, {
      senderName: `={{ ${config("empresa")} }}`,
    }),
    { ...reintentar, ...sigue, credentials: cred.gmail }),
  codigoNodo("Preparar el aviso", 3360, "preparar-aviso.js"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 3600,
    mail(`={{ ${config("emailAviso")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}", {
      replyTo: `={{ ${revisado("turno.mail")} }}`,
    }),
    { ...reintentar, ...sigue, credentials: cred.gmail }),
  codigoNodo("Armar el detalle", 3840, "armar-detalle.js"),
  nodoHistorial(nodo, 4080),
);

const connections = {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Es una reserva?": salidas(a("Revisar el turno"), a("Responder los horarios")),
  "¿Está libre?": salidas(a("Anotar el turno"), a("Responder: ocupado")),
};
enCadena(connections, [
  "Pedido de reserva", "Datos de la configuración", "Leer la planilla de turnos", "Elegir la pestaña", "Leer los turnos",
  "Leer tu calendario", "Horarios ocupados", "¿Es una reserva?",
]);
enCadena(connections, ["Revisar el turno", "¿Está libre?"]);
enCadena(connections, [
  "Anotar el turno", "Agendar en tu calendario", "Responder: reservado", "Confirmar al cliente", "Preparar el aviso",
  "Avisarte", "Armar el detalle", "Registrar en el historial",
]);

escribirPlantilla(destino, "Reserva de turnos", nodos, connections);
