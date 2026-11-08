// Genera n8n/templates/suscripciones-mercadopago.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/suscripciones-mercadopago/generar.mjs
//
// Recorrido: cada una hora busca las suscripciones de la cuenta de Mercado
// Pago (/preapproval/search) y los cobros de suscripciones rechazados de los
// últimos días → arma las novedades (altas, pausas, bajas y cobros
// rechazados) → descarta las ya avisadas → un aviso para vos y, si elegiste,
// un mail a cada suscriptor con un cobro rechazado → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, enCadena, escribirPlantilla, mail, nodoBuscarPagosMP, nodoEjecutarAhora,
  nodoHistorial, nodosMailsAClientes, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "suscripciones-mercadopago.json");

const constructor = armador(aqui, {
  prefijoNodos: "2d7e1f59-8a3b-4c6d-9f4e",
  prefijoCondiciones: "c9a4e7b3-5f1d-4b8a-e6c2",
  prefijoAsignaciones: "f1b5d8c4-6a2e-4d9b-b8c3",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const PAGINA = 50;

const nodos = [
  nodo("Cada una hora", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "hours", hoursInterval: 1 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["desde", "%%automatizacion.desde%%", "number"],
    ["cuenta", "%%mercadopago.cuenta%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["escribirAlCliente", "%%config.escribirAlCliente%%", "string"],
    ["textoCliente", "%%config.textoCliente%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Armar la búsqueda", 480, "armar-busqueda.js"),
  nodo("Buscar las suscripciones", "n8n-nodes-base.httpRequest", 4.2, 720, {
    method: "GET",
    url: "https://api.mercadopago.com/preapproval/search",
    authentication: "genericCredentialType",
    genericAuthType: "oAuth2Api",
    ...consulta({ limit: String(PAGINA) }),
    options: {
      pagination: {
        pagination: {
          paginationMode: "updateAParameterInEachRequest",
          parameters: { parameters: [{ type: "qs", name: "offset", value: `={{ $pageCount * ${PAGINA} }}` }] },
          paginationCompleteWhen: "other",
          completeExpression: `={{ ($response.body.results ?? []).length < ${PAGINA} }}`,
          limitPagesFetched: true,
          maxRequests: 20,
        },
      },
    },
  }, { ...reintentar, credentials: cred.mercadoPago }),
  nodoBuscarPagosMP(nodo, {
    nombre: "Buscar los cobros rechazados",
    x: 960,
    consulta: {
      status: "rejected",
      range: "date_created",
      begin_date: "={{ $('Armar la búsqueda').first().json.desde }}",
      end_date: "NOW",
      sort: "date_created",
      criteria: "desc",
    },
    extra: { executeOnce: true },
  }),
  codigoNodo("Novedades", 1200, "novedades.js", false, { executeOnce: true }),
  nodo("Filtrar las ya avisadas", "n8n-nodes-base.httpRequest", 4.2, 1440,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    reintentar),
  codigoNodo("A quiénes escribirles", 1680, "a-quienes-escribirles.js"),
  si("¿Hay que avisarte?", 1920, "={{ $json.aviso !== null }}"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 2160,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $('A quiénes escribirles').first().json.aviso.asunto }}",
      "={{ $('A quiénes escribirles').first().json.aviso.texto }}"),
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 0 }),
);
const mails = nodosMailsAClientes(constructor, { x: 2400, despues: "Armar el detalle" });
nodos.push(
  ...mails.nodos,
  codigoNodo("Armar el detalle", 3600, "armar-detalle.js"),
  nodoHistorial(nodo, 3840, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada una hora": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
  ...mails.connections,
};
enCadena(connections, [
  "Datos de la configuración", "Armar la búsqueda", "Buscar las suscripciones", "Buscar los cobros rechazados", "Novedades",
  "Filtrar las ya avisadas", "A quiénes escribirles", "¿Hay que avisarte?",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay que avisarte?": salidas(a("Avisarte"), a("¿Hay a quién escribirle?")),
  "Avisarte": salidas(a("¿Hay a quién escribirle?")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Suscripciones de Mercado Pago", nodos, connections);
