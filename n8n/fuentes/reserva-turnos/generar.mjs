// Genera n8n/templates/reserva-turnos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (la pestaña se elige con el de
// ../recordatorio-turnos, la misma planilla): se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/reserva-turnos/generar.mjs
//
// La página de reservas (app/reservar, app/api/reservas) y la del link de cada
// turno (app/turno, app/api/turnos) llaman al webhook y esperan la respuesta.
// Siempre: lee la planilla de turnos y tu Google Calendar → horarios ocupados
// entre «desde» y «hasta». Después, según lo que pide la web:
// - horarios: se los devuelve (los libres los calcula la web con tu horario).
// - reservar: revisa que siga libre → la anota en la planilla → la agenda en
//   tu calendario → responde «reservado» → confirmación al cliente (con el
//   link de su turno) → aviso para vos → Historial. Si el calendario o los
//   mails fallan, el turno igual queda.
// - ver, confirmar, cancelar o cambiar (desde el link del turno): busca el
//   turno → lo anota en la planilla → lo saca o lo mueve en tu calendario →
//   responde → mails (al cliente, para vos y, si se canceló, a la lista de
//   espera de ese día) → Historial.
// - espera: anota a alguien en la lista de espera (una fila más de la
//   planilla de turnos, sin hora) → responde → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoHistorial,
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
        // id, descripción y la marca del mail: para encontrar el evento de un turno que se cambia o se cancela.
        fields: "items(id,status,transparency,start,end,description,extendedProperties)",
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
    mail(`={{ ${revisado("confirmacion.para")} }}`, `={{ ${revisado("confirmacion.asunto")} }}`, `={{ ${revisado("confirmacion.texto")} }}`),
    { ...reintentar, ...sigue, credentials: cred.gmail }),
  codigoNodo("Preparar el aviso", 3360, "preparar-aviso.js"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 3600,
    mail(`={{ ${config("emailAviso")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}", {
      replyTo: `={{ ${revisado("turno.mail")} }}`,
    }),
    { ...reintentar, ...sigue, credentials: cred.gmail }),
  codigoNodo("Armar el detalle", 3840, "armar-detalle.js"),
  nodoHistorial(nodo, 4080, {}, { claves: "={{ $json.claves }}" }),
);

// Desde el link del turno: ver, confirmar, cancelar o cambiar.
const buscado = (campo) => `$('Buscar el turno').first().json.${campo}`;
fila(600);
nodos.push(
  si("¿Es sobre un turno?", 1920, "={{ ['ver', 'confirmar', 'cancelar', 'cambiar'].includes($json.accion) }}", { y: 500 }),
  codigoNodo("Buscar el turno", 2160, "buscar-turno.js"),
  si("¿Cambia algo?", 2400, "={{ $json.cambia }}"),
  responder("Responder: turno", 2640, "$json.respuesta", { y: 800 }),
  nodo("Anotar el cambio", "n8n-nodes-base.httpRequest", 4.2, 2640,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
    }),
    // Si falla, la web no recibe respuesta y le dice al cliente que pruebe de nuevo: no cambió nada.
    { ...reintentar, credentials: cred.sheets }),
  si("¿Cambia tu calendario?", 2880, `={{ Boolean(${buscado("calendario.metodo")}) }}`),
  nodo("Cambiar tu calendario", "n8n-nodes-base.httpRequest", 4.2, 3120,
    google("calendar", `={{ ${buscado("calendario.metodo")} }}`, `={{ ${buscado("calendario.url")} }}`, {
      ...cuerpoJson(`={{ JSON.stringify(${buscado("calendario.cuerpo")}) }}`),
      // Borrar responde vacío (204): leída como JSON daba error y se reintentaba. La respuesta no se usa.
      options: { response: { response: { responseFormat: "text" } } },
    }),
    // Si falla, el turno ya quedó cambiado en la planilla: se sigue y el Historial lo dice.
    { ...reintentar, ...sigue, credentials: cred.calendar, y: 500 }),
  responder("Responder: listo", 3360, buscado("respuesta")),
  si("¿Avisar a la lista de espera?", 3600, `={{ ${buscado("ids")} !== '' }}`),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 3840,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: `={{ ${buscado("ids")} }}` }),
    { ...reintentar, y: 500 }),
  codigoNodo("Mails del cambio", 4080, "mails-del-cambio.js"),
  si("¿Hay mails del cambio?", 4320, "={{ !$json.nada }}"),
  nodo("Mandar los mails del cambio", "n8n-nodes-base.gmail", 2.1, 4560,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}", { replyTo: "={{ $json.responderA }}" }),
    // Si falla uno, siguen los demás: el Historial dice cuáles no salieron.
    { ...reintentar, ...sigue, credentials: cred.gmail, y: 500 }),
  codigoNodo("Detalle del cambio", 4800, "detalle-del-cambio.js"),
);

// La lista de espera.
fila(1000);
nodos.push(
  si("¿Es para la lista de espera?", 2160, "={{ $json.accion === 'espera' }}", { y: 1100 }),
  codigoNodo("Preparar la lista de espera", 2400, "preparar-espera.js"),
  si("¿Ya estaba en la lista?", 2640, "={{ $json.yaEsta }}"),
  responder("Responder: ya estaba", 2880, "{ ok: true, estado: 'espera' }", { y: 1200 }),
  nodo("Anotar en la lista de espera", "n8n-nodes-base.httpRequest", 4.2, 2880,
    google("sheets", "POST",
      `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values/' + encodeURIComponent($json.hoja + '!A1') + ':append' }}`, {
        ...consulta({ valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS" }),
        ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
      }),
    { ...reintentar, credentials: cred.sheets }),
  responder("Responder: en la lista", 3120, "{ ok: true, estado: 'espera' }"),
  codigoNodo("Detalle de la lista de espera", 3360, "detalle-espera.js"),
);

const connections = {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Es una reserva?": salidas(a("Revisar el turno"), a("¿Es sobre un turno?")),
  "¿Está libre?": salidas(a("Anotar el turno"), a("Responder: ocupado")),
  "¿Es sobre un turno?": salidas(a("Buscar el turno"), a("¿Es para la lista de espera?")),
  "¿Es para la lista de espera?": salidas(a("Preparar la lista de espera"), a("Responder los horarios")),
  "Buscar el turno": salidas(a("¿Cambia algo?")),
  "¿Cambia algo?": salidas(a("Anotar el cambio"), a("Responder: turno")),
  "Anotar el cambio": salidas(a("¿Cambia tu calendario?")),
  "¿Cambia tu calendario?": salidas(a("Cambiar tu calendario"), a("Responder: listo")),
  "Cambiar tu calendario": salidas(a("Responder: listo")),
  "Responder: listo": salidas(a("¿Avisar a la lista de espera?")),
  "¿Avisar a la lista de espera?": salidas(a("Filtrar los ya avisados"), a("Mails del cambio")),
  "Filtrar los ya avisados": salidas(a("Mails del cambio")),
  "Mails del cambio": salidas(a("¿Hay mails del cambio?")),
  "¿Hay mails del cambio?": salidas(a("Mandar los mails del cambio"), a("Detalle del cambio")),
  "Mandar los mails del cambio": salidas(a("Detalle del cambio")),
  "Detalle del cambio": salidas(a("Registrar en el historial")),
  "Preparar la lista de espera": salidas(a("¿Ya estaba en la lista?")),
  "¿Ya estaba en la lista?": salidas(a("Responder: ya estaba"), a("Anotar en la lista de espera")),
  "Anotar en la lista de espera": salidas(a("Responder: en la lista")),
  "Responder: en la lista": salidas(a("Detalle de la lista de espera")),
  "Detalle de la lista de espera": salidas(a("Registrar en el historial")),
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
