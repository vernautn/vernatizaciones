// Genera n8n/templates/preguntas-mercadolibre.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/preguntas-mercadolibre/generar.mjs
//
// Recorrido (cada 10 minutos, o con «Probar ahora»): busca las preguntas sin
// responder de la cuenta → descarta las ya procesadas (/api/n8n/nuevos) → por
// cada una, lee la publicación y Gemini piensa la respuesta → si la empresa
// eligió que responda sola y la IA está segura, responde en Mercado Libre →
// las demás van por mail a la empresa → Historial (marca todas como vistas).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, deAUno, enCadena, escribirPlantilla, mail, nodoEjecutarAhora,
  nodoHistorial, nodoIA, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "preguntas-mercadolibre.json");

const constructor = armador(aqui, {
  prefijoNodos: "8c2f5a91-3e7d-4b6a-c1e4",
  prefijoCondiciones: "d5b8e2a7-4c1f-4e9d-a6b3",
  prefijoAsignaciones: "f1c6a3e8-7b2d-4d5f-9e1a",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const ML = { authentication: "genericCredentialType", genericAuthType: "oAuth2Api" };
const aviso = (campo) => `$('Armar el aviso').first().json.${campo}`;

const nodos = [
  nodo("Cada 10 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 10 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["desde", "%%automatizacion.desde%%", "number"],
    ["cuenta", "%%mercadolibre.cuenta%%", "string"],
    ["modo", "%%config.modo%%", "string"],
    ["infoNegocio", "%%config.infoNegocio%%", "string"],
    ["emailAviso", "%%config.emailAviso%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  nodo("Buscar las preguntas", "n8n-nodes-base.httpRequest", 4.2, 480, {
    method: "GET",
    url: "https://api.mercadolibre.com/questions/search",
    ...ML,
    ...consulta({
      seller_id: `={{ ${config("cuenta")} }}`,
      status: "UNANSWERED",
      api_version: "4",
      sort_fields: "date_created",
      sort_types: "DESC",
      limit: "50",
    }),
    options: {},
  }, { ...reintentar, credentials: cred.mercadoLibre }),
  codigoNodo("Preguntas nuevas", 720, "preguntas-nuevas.js"),
  nodo("Filtrar las ya vistas", "n8n-nodes-base.httpRequest", 4.2, 960,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.claves }}" }),
    reintentar),
  codigoNodo("Preguntas para responder", 1200, "hay-nuevas.js"),
  // Si no se puede leer la publicación, la IA responde solo con la información del negocio (o deriva).
  nodo("Ver la publicación", "n8n-nodes-base.httpRequest", 4.2, 1440, {
    method: "GET",
    url: "={{ 'https://api.mercadolibre.com/items/' + encodeURIComponent($json.publicacion) }}",
    ...ML,
    ...consulta({ attributes: "id,title,price,currency_id,available_quantity,condition,permalink,shipping,warranty,attributes" }),
    options: {},
  }, { ...reintentar, onError: "continueRegularOutput", credentials: cred.mercadoLibre }),
  codigoNodo("Armar el pedido", 1680, "armar-pedido.js", true),
  // Con varias preguntas, los errores siguen en la misma salida (así los items no se separan).
  nodoIA(nodo, "Pensar la respuesta con IA", 1920, "pedido", { onError: "continueRegularOutput" }),
  codigoNodo("Leer las respuestas", 2160, "leer-respuestas.js"),
);

// Primero (arriba) se responden las que salen solas; después se arma el aviso con todo.
fila(0);
nodos.push(
  nodo("Las que respondemos", "n8n-nodes-base.filter", 2.2, 2400, {
    conditions: {
      options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
      conditions: [
        {
          id: "8c2f5a91-3e7d-4b6a-c1e4-0000000000f1",
          leftValue: "={{ $json.responder }}",
          rightValue: "",
          operator: { type: "boolean", operation: "true", singleValue: true },
        },
      ],
      combinator: "and",
    },
    options: {},
  }),
  nodo("Responder en Mercado Libre", "n8n-nodes-base.httpRequest", 4.2, 2640, {
    method: "POST",
    url: "https://api.mercadolibre.com/answers",
    ...ML,
    ...cuerpoJson("={{ JSON.stringify({ question_id: Number($json.id), text: $json.respuesta }) }}"),
    options: deAUno(500),
  }, { ...reintentar, onError: "continueRegularOutput", credentials: cred.mercadoLibre }),
);
fila(300);
nodos.push(
  codigoNodo("Armar el aviso", 2400, "armar-aviso.js"),
  si("¿Te avisamos?", 2640, "={{ $json.avisar }}"),
  nodo("Mandarte las preguntas", "n8n-nodes-base.gmail", 2.1, 2880,
    mail(`={{ ${config("emailAviso")} }}`, `={{ ${aviso("asunto")} }}`, `={{ ${aviso("texto")} }}`),
    { ...reintentar, credentials: cred.gmail, y: 200 }),
  nodoHistorial(nodo, 3120, {}, {
    resultado: `={{ ${aviso("resultado")} }}`,
    detalle: `={{ ${aviso("detalle")} }}`,
    claves: `={{ ${aviso("claves")} }}`,
  }),
);

const connections = {
  "Cada 10 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Buscar las preguntas", "Preguntas nuevas", "Filtrar las ya vistas", "Preguntas para responder",
  "Ver la publicación", "Armar el pedido", "Pensar la respuesta con IA",
]);
Object.assign(connections, {
  "Pensar la respuesta con IA": salidas(a("Leer las respuestas")),
  // Dos ramas: la de arriba (responder) corre antes que la de abajo (avisar).
  "Leer las respuestas": salidas(a("Las que respondemos", "Armar el aviso")),
  "Las que respondemos": salidas(a("Responder en Mercado Libre")),
  "Armar el aviso": salidas(a("¿Te avisamos?")),
  // IF: salida 0 = sí, salida 1 = no.
  "¿Te avisamos?": salidas(a("Mandarte las preguntas"), a("Registrar en el historial")),
  "Mandarte las preguntas": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Respuestas con IA a preguntas de Mercado Libre", nodos, connections);
