// Genera n8n/templates/respuestas-ia-mensajes.json (la plantilla que usa la web).
// El código de los nodos Code vive en los .js de esta carpeta: se edita ahí,
// se prueba con probar.mjs y se regenera la plantilla con:
//   node n8n/fuentes/respuestas-ia-mensajes/generar.mjs
//
// Recorrido: la web recibe el mensaje de WhatsApp (webhook de Meta) y dispara
// este workflow con el mensaje y lo último de la conversación → Gemini piensa
// la respuesta con la información del negocio → se responde por WhatsApp → se
// guarda la respuesta → si hace falta una persona (o no se pudo responder, o
// es una conversación nueva y la empresa pidió saberlo), se le manda la
// conversación por mail a la empresa → (si configuró la planilla de
// pendientes y hace falta una persona) se anota la tarea → Historial.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { a, alWeb, armador, config, datosTareas, nodosTareas, cred, cuerpoJson, enCadena, mail, reintentar, revisar, salidas } from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "respuestas-ia-mensajes.json");

// Gemini (API generateContent). Cambiar de modelo es cambiar esta línea.
const MODELO_IA = "gemini-3.1-flash-lite";
// Versión de la API de Meta: la misma que lib/whatsapp/api.ts.
const VERSION_GRAPH = "v26.0";

const constructor = armador(aqui, {
  prefijoNodos: "2f6c8a15-7d3e-4b9a-c1e4",
  prefijoCondiciones: "e8b4d2a6-1c5f-4a7e-9b3d",
  prefijoAsignaciones: "4a7e1c93-6b2d-4f8a-a5c1",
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
    ["numeroId", "%%whatsapp.numeroId%%", "string"],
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
  nodo("Responder por WhatsApp", "n8n-nodes-base.httpRequest", 4.2, 1440, {
    method: "POST",
    url: `={{ 'https://graph.facebook.com/${VERSION_GRAPH}/' + ${config("numeroId")} + '/messages' }}`,
    authentication: "genericCredentialType",
    genericAuthType: "httpHeaderAuth",
    ...cuerpoJson(
      "={{ JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: $json.contacto, type: 'text', text: { preview_url: false, body: $json.respuesta } }) }}",
    ),
    options: {},
  }, { ...reintentar, onError: "continueErrorOutput", credentials: cred.whatsapp }),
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

const connections = { "Nuevo mensaje": salidas(a("Datos de la configuración")), ...tareas.connections };
enCadena(connections, ["Datos de la configuración", "Armar el pedido", "¿Hace falta la IA?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hace falta la IA?": salidas(a("Pensar la respuesta con IA"), a("Leer la respuesta")),
  // Nodos con «continueErrorOutput»: salida 0 = bien, salida 1 = error.
  "Pensar la respuesta con IA": salidas(a("Leer la respuesta"), a("Leer la respuesta")),
  "Leer la respuesta": salidas(a("Responder por WhatsApp")),
  "Responder por WhatsApp": salidas(a("Guardar la respuesta"), a("¿Hay que avisarte?")),
  "Guardar la respuesta": salidas(a("¿Hay que avisarte?")),
  "¿Hay que avisarte?": salidas(a("Armar el aviso"), a("Qué anotar")),
  "Armar el aviso": salidas(a("Avisarte por mail")),
  "Avisarte por mail": salidas(a("Qué anotar")),
  "Qué anotar": salidas(a("¿Anotar tareas?")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

revisar(nodos, connections);

const plantilla = {
  name: "Respuestas automáticas con IA por WhatsApp",
  nodes: nodos,
  connections,
  settings: { executionOrder: "v1", timezone: "America/Argentina/Buenos_Aires" },
};
writeFileSync(destino, JSON.stringify(plantilla, null, 2) + "\n", "utf8");
console.log(`Escrita ${destino}: ${nodos.length} nodos`);
