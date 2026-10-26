// Genera n8n/templates/respuestas-ia-instagram.json (la plantilla que usa la web).
// Usa el mismo código de nodos que la de WhatsApp (n8n/fuentes/respuestas-ia-mensajes),
// que sirve para los dos canales: se edita y se prueba allá. Se regenera con:
//   node n8n/fuentes/respuestas-ia-instagram/generar.mjs
//
// Recorrido: igual que WhatsApp (la web recibe el mensaje directo por el
// webhook de Meta y dispara este workflow → Gemini → se responde por la API de
// Instagram → si hace falta una persona o es una conversación nueva, mail a la
// empresa → tarea en la planilla de pendientes → Historial). Además,
// cada lunes renueva el permiso de Instagram (dura 60 días) y le pasa el nuevo
// a la web, que actualiza la credencial.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { a, alWeb, armador, config, datosTareas, nodosTareas, consulta, cred, cuerpoJson, enCadena, mail, reintentar, revisar, salidas } from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const codigo = join(aqui, "..", "respuestas-ia-mensajes");
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "respuestas-ia-instagram.json");

// Gemini (API generateContent): el mismo modelo que WhatsApp.
const MODELO_IA = "gemini-3.1-flash-lite";
// Versión de la API de Meta: la misma que lib/whatsapp/api.ts.
const VERSION_GRAPH = "v26.0";

const constructor = armador(codigo, {
  prefijoNodos: "9c3e7b21-4a8f-4d6c-b2e9",
  prefijoCondiciones: "f1a5c8e3-2b7d-4c9a-8e4f",
  prefijoAsignaciones: "7b2d9f46-3e1c-4a8b-b6d2",
});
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
    ["avisarNuevas", "%%config.avisarNuevas%%", "string"],
    ...datosTareas,
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Armar el pedido", 480, "armar-pedido.js"),
  si("¿Hace falta la IA?", 720, "={{ $json.usarIA }}"),
  nodo("Pensar la respuesta con IA", "n8n-nodes-base.httpRequest", 4.2, 960, {
    method: "POST",
    url: `https://generativelanguage.googleapis.com/v1beta/models/${MODELO_IA}:generateContent`,
    authentication: "genericCredentialType",
    genericAuthType: "httpHeaderAuth",
    ...cuerpoJson("={{ JSON.stringify($json.pedido) }}"),
    options: { timeout: 60000 },
    // Gemini a veces responde «alta demanda» (503): en un chat conviene insistir un poco más.
  }, { ...reintentar, maxTries: 5, onError: "continueErrorOutput", credentials: cred.ia, y: 0 }),
  codigoNodo("Leer la respuesta", 1200, "leer-respuesta.js"),
  nodo("Responder por Instagram", "n8n-nodes-base.httpRequest", 4.2, 1440, {
    method: "POST",
    url: `https://graph.instagram.com/${VERSION_GRAPH}/me/messages`,
    authentication: "genericCredentialType",
    genericAuthType: "httpQueryAuth",
    ...cuerpoJson("={{ JSON.stringify({ recipient: { id: $json.contacto }, message: { text: $json.respuesta } }) }}"),
    options: {},
  }, { ...reintentar, onError: "continueErrorOutput", credentials: cred.instagram }),
  nodo("Guardar la respuesta", "n8n-nodes-base.httpRequest", 4.2, 1680,
    alWeb("%%motor.mensajesUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      canal: `={{ ${mensaje("canal")} }}`,
      contacto: `={{ ${mensaje("contacto")} }}`,
      texto: `={{ ${mensaje("respuesta")} }}`,
    }),
    // Si no se guarda, la respuesta ya salió: solo se pierde contexto.
    { ...reintentar, onError: "continueRegularOutput", y: 0 }),
  si("¿Hay que avisarte?", 1920,
    // Si hace falta una persona, si no se pudo responder, o si es una conversación nueva y la empresa pidió saberlo.
    `={{ ${mensaje("derivar")} || !$('Guardar la respuesta').isExecuted || (${config("avisarNuevas")} === 'si' && ${mensaje("nueva")}) }}`),
  codigoNodo("Armar el aviso", 2160, "armar-aviso.js", false, { y: 0 }),
  nodo("Avisarte por mail", "n8n-nodes-base.gmail", 2.1, 2400,
    mail(`={{ ${config("emailAviso")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail, y: 0 }),
  codigoNodo("Qué anotar", 2640, "que-anotar.js"),
);
const tareas = nodosTareas(constructor, { x: 2880, y: 100, despues: "Armar el detalle" });
nodos.push(
  ...tareas.nodos,
  codigoNodo("Armar el detalle", 4320, "armar-detalle.js"),
  nodo("Registrar en el historial", "n8n-nodes-base.httpRequest", 4.2, 4560,
    alWeb("%%motor.callbackUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      resultado: "={{ $json.resultado }}",
      detalle: "={{ $json.detalle }}",
      n8n_ejecucion_id: "={{ $execution.id }}",
    }),
    reintentar),
);

// --- Cada lunes: renovar el permiso de Instagram ---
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

const connections = { "Nuevo mensaje": salidas(a("Datos de la configuración")), ...tareas.connections };
enCadena(connections, ["Datos de la configuración", "Armar el pedido", "¿Hace falta la IA?"]);
enCadena(connections, ["Cada lunes", "Renovar el permiso", "Guardar el permiso nuevo"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hace falta la IA?": salidas(a("Pensar la respuesta con IA"), a("Leer la respuesta")),
  // Nodos con «continueErrorOutput»: salida 0 = bien, salida 1 = error.
  "Pensar la respuesta con IA": salidas(a("Leer la respuesta"), a("Leer la respuesta")),
  "Leer la respuesta": salidas(a("Responder por Instagram")),
  "Responder por Instagram": salidas(a("Guardar la respuesta"), a("¿Hay que avisarte?")),
  "Guardar la respuesta": salidas(a("¿Hay que avisarte?")),
  "¿Hay que avisarte?": salidas(a("Armar el aviso"), a("Qué anotar")),
  "Armar el aviso": salidas(a("Avisarte por mail")),
  "Avisarte por mail": salidas(a("Qué anotar")),
  "Qué anotar": salidas(a("¿Anotar tareas?")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

revisar(nodos, connections);

const plantilla = {
  name: "Respuestas automáticas con IA por Instagram",
  nodes: nodos,
  connections,
  settings: { executionOrder: "v1", timezone: "America/Argentina/Buenos_Aires" },
};
writeFileSync(destino, JSON.stringify(plantilla, null, 2) + "\n", "utf8");
console.log(`Escrita ${destino}: ${nodos.length} nodos`);
