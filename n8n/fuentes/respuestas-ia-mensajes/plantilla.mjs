// Arma las plantillas de Respuestas con IA (WhatsApp, Instagram y Messenger): el mismo
// recorrido y el mismo código (los .js de esta carpeta); cambia cómo se le
// responde al cliente y, en Instagram, la renovación semanal del permiso.
//
// Recorrido: la web recibe el mensaje (webhook de Meta) y dispara el workflow
// con el mensaje y lo último de la conversación → (si la empresa configuró una
// planilla de información) se lee, para responder con lo que está al día →
// Gemini piensa la respuesta, la clasifica y dice si el cliente está molesto →
// se responde → se guarda la respuesta y la clasificación (para la bandeja de
// mensajes del panel) → si hace falta una persona, el cliente está molesto, no
// se pudo responder, o es una conversación nueva y la empresa pidió saberlo,
// se le manda la conversación por mail → (si configuró la planilla de
// pendientes y hace falta una persona) se anota la tarea → Historial.
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, datosTareas, enCadena, escribirPlantilla, google, mail,
  nodoHistorial, nodoIA, nodosTareas, reintentar, salidas,
} from "../comun.mjs";

/** Versión de la API de Meta: la misma que lib/whatsapp/api.ts. */
export const VERSION_GRAPH = "v26.0";

/** canal: "whatsapp" | "instagram" | "messenger". carpeta: donde está el código de los nodos (esta). */
export function generarRespuestasIA({ carpeta, destino, nombre, prefijos, canal }) {
  const whatsapp = canal === "whatsapp";
  const constructor = armador(carpeta, prefijos);
  const { nodo, fila, codigoNodo, si, datos } = constructor;
  const mensaje = (campo) => `$('Leer la respuesta').first().json.${campo}`;

  const nodos = [
    nodo("Nuevo mensaje", "n8n-nodes-base.webhook", 2, 0, {
      httpMethod: "POST",
      path: "%%motor.webhookRuta%%",
      responseMode: "onReceived",
      options: {},
    }, { y: 100, webhookId: "%%automatizacion.id%%" }),
    datos(240, [
      ["infoNegocio", "%%config.infoNegocio%%", "string"],
      ["emailAviso", "%%config.emailAviso%%", "string"],
      ["empresa", "%%empresa.nombre%%", "string"],
      ...(whatsapp ? [["numeroId", "%%whatsapp.numeroId%%", "string"]] : []),
      ["avisarNuevas", "%%config.avisarNuevas%%", "string"],
      ["planillaInfo", "%%config.planillaInfo.id%%", "string"],
      ["planillaInfoGid", "%%config.planillaInfo.gid%%", "string"],
      ...datosTareas,
    ], { y: 100 }),
  ];
  fila(100);

  // Los celulares de Argentina llegan como 549…, pero Meta compara la lista de
  // destinatarios (números de prueba) sin el 9 y rechaza el envío con #131030.
  // Mandando a 54… (sin el 9) Meta lo entrega igual al mismo WhatsApp
  // (probado el 2026-11-18: respondió wa_id 549…).
  const responder = whatsapp
    ? nodo("Responder por WhatsApp", "n8n-nodes-base.httpRequest", 4.2, 1920, {
        method: "POST",
        url: `={{ 'https://graph.facebook.com/${VERSION_GRAPH}/' + ${config("numeroId")} + '/messages' }}`,
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        ...cuerpoJson(
          "={{ JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: String($json.contacto).replace(/^549(\\d{10})$/, '54$1'), type: 'text', text: { preview_url: false, body: $json.respuesta } }) }}",
        ),
        options: {},
      }, { ...reintentar, onError: "continueErrorOutput", credentials: cred.whatsapp })
    : canal === "messenger"
      // Con el token de la página. RESPONSE: es la respuesta a un mensaje del cliente (ventana de 24 h).
      ? nodo("Responder por Facebook", "n8n-nodes-base.httpRequest", 4.2, 1920, {
          method: "POST",
          url: `https://graph.facebook.com/${VERSION_GRAPH}/me/messages`,
          authentication: "genericCredentialType",
          genericAuthType: "httpQueryAuth",
          ...cuerpoJson("={{ JSON.stringify({ recipient: { id: $json.contacto }, messaging_type: 'RESPONSE', message: { text: $json.respuesta } }) }}"),
          options: {},
        }, { ...reintentar, onError: "continueErrorOutput", credentials: cred.messenger })
    : nodo("Responder por Instagram", "n8n-nodes-base.httpRequest", 4.2, 1920, {
        method: "POST",
        url: `https://graph.instagram.com/${VERSION_GRAPH}/me/messages`,
        authentication: "genericCredentialType",
        genericAuthType: "httpQueryAuth",
        ...cuerpoJson("={{ JSON.stringify({ recipient: { id: $json.contacto }, message: { text: $json.respuesta } }) }}"),
        options: {},
      }, { ...reintentar, onError: "continueErrorOutput", credentials: cred.instagram });

  /** La clasificación del mensaje que llegó (para la bandeja de mensajes). */
  const clasificacion = {
    entrante_id: `={{ ${mensaje("entranteId")} }}`,
    derivar: `={{ ${mensaje("derivar")} }}`,
    insatisfecho: `={{ ${mensaje("insatisfecho")} }}`,
    categoria: `={{ ${mensaje("categoria")} }}`,
    motivo: `={{ ${mensaje("motivo")} }}`,
    puntaje: `={{ ${mensaje("puntaje")} ?? '' }}`,
  };
  const conversacion = {
    automatizacion_id: "%%automatizacion.id%%",
    canal: `={{ ${mensaje("canal")} }}`,
    contacto: `={{ ${mensaje("contacto")} }}`,
  };

  nodos.push(
    si("¿Hay planilla de información?", 480, `={{ Boolean(${config("planillaInfo")}) }}`),
    // Todas las pestañas con lo que se ve en cada celda (los precios, con su formato).
    // Si falla, se responde igual con la información de la configuración (y el Historial lo cuenta).
    nodo("Leer la información", "n8n-nodes-base.httpRequest", 4.2, 720,
      google("sheets", "GET", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planillaInfo")} }}`, {
        ...consulta({
          includeGridData: "true",
          fields: "sheets(properties(sheetId,title),data(rowData(values(formattedValue))))",
        }),
      }),
      { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 0 }),
    codigoNodo("Armar el pedido", 960, "armar-pedido.js"),
    si("¿Hace falta la IA?", 1200, "={{ $json.usarIA }}"),
    nodoIA(nodo, "Pensar la respuesta con IA", 1440, "pedido", { y: 0 }),
    codigoNodo("Leer la respuesta", 1680, "leer-respuesta.js"),
    responder,
    nodo("Guardar la respuesta", "n8n-nodes-base.httpRequest", 4.2, 2160,
      alWeb("%%motor.mensajesUrl%%", { ...conversacion, texto: `={{ ${mensaje("respuesta")} }}`, ...clasificacion }),
      // Si no se guarda, la respuesta ya salió: solo se pierde contexto.
      { ...reintentar, onError: "continueRegularOutput", y: 0 }),
    // No se le pudo responder: igual queda lo que quería el cliente (la bandeja lo muestra «sin responder»).
    nodo("Guardar la clasificación", "n8n-nodes-base.httpRequest", 4.2, 2160,
      alWeb("%%motor.mensajesUrl%%", { ...conversacion, ...clasificacion }),
      { ...reintentar, onError: "continueRegularOutput", y: 300 }),
    si("¿Hay que avisarte?", 2400,
      // Si hace falta una persona, si el cliente está molesto, si no se pudo responder,
      // o si es una conversación nueva y la empresa pidió saberlo.
      `={{ ${mensaje("derivar")} || ${mensaje("insatisfecho")} || !$('Guardar la respuesta').isExecuted || (${config("avisarNuevas")} === 'si' && ${mensaje("nueva")}) }}`),
    codigoNodo("Armar el aviso", 2640, "armar-aviso.js", false, { y: 0 }),
    nodo("Avisarte por mail", "n8n-nodes-base.gmail", 2.1, 2880,
      mail(`={{ ${config("emailAviso")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
      { ...reintentar, credentials: cred.gmail, y: 0 }),
    codigoNodo("Qué anotar", 3120, "que-anotar.js"),
  );
  const tareas = nodosTareas(constructor, { x: 3360, y: 100, despues: "Armar el detalle" });
  nodos.push(...tareas.nodos, codigoNodo("Armar el detalle", 4800, "armar-detalle.js"), nodoHistorial(nodo, 5040));

  const connections = { "Nuevo mensaje": salidas(a("Datos de la configuración")), ...tareas.connections };
  enCadena(connections, ["Datos de la configuración", "¿Hay planilla de información?"]);
  Object.assign(connections, {
    // IF: salida 0 = sí, salida 1 = no.
    "¿Hay planilla de información?": salidas(a("Leer la información"), a("Armar el pedido")),
    "Leer la información": salidas(a("Armar el pedido")),
    "Armar el pedido": salidas(a("¿Hace falta la IA?")),
    "¿Hace falta la IA?": salidas(a("Pensar la respuesta con IA"), a("Leer la respuesta")),
    // Nodos con «continueErrorOutput»: salida 0 = bien, salida 1 = error.
    "Pensar la respuesta con IA": salidas(a("Leer la respuesta"), a("Leer la respuesta")),
    "Leer la respuesta": salidas(a(responder.name)),
    [responder.name]: salidas(a("Guardar la respuesta"), a("Guardar la clasificación")),
    "Guardar la respuesta": salidas(a("¿Hay que avisarte?")),
    "Guardar la clasificación": salidas(a("¿Hay que avisarte?")),
    "¿Hay que avisarte?": salidas(a("Armar el aviso"), a("Qué anotar")),
    "Armar el aviso": salidas(a("Avisarte por mail")),
    "Avisarte por mail": salidas(a("Qué anotar")),
    "Qué anotar": salidas(a("¿Anotar tareas?")),
    "Armar el detalle": salidas(a("Registrar en el historial")),
  });

  if (canal === "instagram") {
    // El permiso de Instagram dura 60 días: se renueva cada lunes y la web actualiza la credencial.
    fila(400);
    nodos.push(
      nodo("Cada lunes", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
        rule: { interval: [{ field: "cronExpression", expression: "0 4 * * 1" }] },
      }),
      nodo("Renovar el permiso", "n8n-nodes-base.httpRequest", 4.2, 240, {
        method: "GET",
        url: "https://graph.instagram.com/refresh_access_token",
        authentication: "genericCredentialType",
        genericAuthType: "httpQueryAuth",
        ...consulta({ grant_type: "ig_refresh_token" }),
        options: {},
      }, { ...reintentar, credentials: cred.instagram }),
      nodo("Guardar el permiso nuevo", "n8n-nodes-base.httpRequest", 4.2, 480,
        alWeb("%%motor.instagramTokenUrl%%", {
          automatizacion_id: "%%automatizacion.id%%",
          token: "={{ $json.access_token }}",
        }),
        reintentar),
    );
    enCadena(connections, ["Cada lunes", "Renovar el permiso", "Guardar el permiso nuevo"]);
  }

  escribirPlantilla(destino, nombre, nodos, connections);
}
