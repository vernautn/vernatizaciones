// Genera n8n/templates/ventas-mercadolibre.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/ventas-mercadolibre/generar.mjs
//
// Recorrido (cada 15 minutos, o con «Probar ahora»): busca las ventas pagadas
// de los últimos 3 días (nunca antes de la activación) → descarta las ya
// cargadas (/api/n8n/nuevos) → lee la planilla de ventas y agrega las nuevas en
// un solo pedido → mira el stock de las publicaciones vendidas y, si la
// empresa lo pidió, avisa las que quedaron con pocas unidades → Historial
// (marca las ventas cargadas). Si la planilla falla, no se marca nada: se
// vuelven a intentar en la vuelta siguiente.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora,
  nodoHistorial, nodoLeerPlanillas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "ventas-mercadolibre.json");

const constructor = armador(aqui, {
  prefijoNodos: "6e1d8b42-5a9c-4f3b-d7e2",
  prefijoCondiciones: "b9a3f6d1-2e8c-4b7a-e5f4",
  prefijoAsignaciones: "c3e7a9b5-6d1f-4a2e-b8c9",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const ML = { authentication: "genericCredentialType", genericAuthType: "oAuth2Api" };
const detalle = (campo) => `$('Armar el detalle').first().json.${campo}`;

const nodos = [
  nodo("Cada 15 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 15 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["desde", "%%automatizacion.desde%%", "number"],
    ["cuenta", "%%mercadolibre.cuenta%%", "string"],
    ["planilla", "%%config.planillaVentas.id%%", "string"],
    ["gid", "%%config.planillaVentas.gid%%", "string"],
    ["stockMinimo", "%%config.stockMinimo%%", "string"],
    ["emailAviso", "%%config.emailAviso%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Armar la búsqueda", 480, "armar-busqueda.js"),
  // Las 50 más nuevas: con una vuelta cada 15 minutos, alcanza de sobra.
  nodo("Buscar las ventas", "n8n-nodes-base.httpRequest", 4.2, 720, {
    method: "GET",
    url: "https://api.mercadolibre.com/orders/search",
    ...ML,
    ...consulta({
      seller: `={{ ${config("cuenta")} }}`,
      "order.status": "paid",
      "order.date_created.from": "={{ $json.desde }}",
      sort: "date_desc",
      limit: "50",
    }),
    options: {},
  }, { ...reintentar, credentials: cred.mercadoLibre }),
  codigoNodo("Ventas encontradas", 960, "ventas-encontradas.js"),
  nodo("Filtrar las ya cargadas", "n8n-nodes-base.httpRequest", 4.2, 1200,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.claves }}" }),
    reintentar),
  codigoNodo("Ventas para cargar", 1440, "hay-nuevas.js"),
  nodoLeerPlanillas(nodo, 1680),
  codigoNodo("Armar las filas", 1920, "armar-filas.js"),
  nodo("Cargar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 2160,
    google("sheets", "POST",
      `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values/' + encodeURIComponent($json.hoja + '!A1') + ':append' }}`,
      {
        ...consulta({ valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS" }),
        ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
      }),
    { ...reintentar, credentials: cred.sheets }),
  // Si falla, las ventas igual quedaron cargadas: solo no se avisa el stock.
  nodo("Ver el stock", "n8n-nodes-base.httpRequest", 4.2, 2400, {
    method: "GET",
    url: "https://api.mercadolibre.com/items",
    ...ML,
    ...consulta({ ids: "={{ $('Armar las filas').first().json.ids }}", attributes: "id,title,available_quantity,permalink" }),
    options: {},
  }, { ...reintentar, onError: "continueRegularOutput", credentials: cred.mercadoLibre }),
  codigoNodo("Armar el detalle", 2640, "armar-detalle.js"),
  si("¿Te avisamos?", 2880, "={{ $json.avisar }}"),
  nodo("Avisarte el stock", "n8n-nodes-base.gmail", 2.1, 3120,
    mail(`={{ ${config("emailAviso")} }}`, `={{ ${detalle("asunto")} }}`, `={{ ${detalle("texto")} }}`),
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 0 }),
  nodoHistorial(nodo, 3360, {}, {
    resultado: `={{ ${detalle("resultado")} }}`,
    detalle: `={{ ${detalle("detalle")} }}`,
    claves: `={{ ${detalle("claves")} }}`,
  }),
);

const connections = {
  "Cada 15 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Armar la búsqueda", "Buscar las ventas", "Ventas encontradas", "Filtrar las ya cargadas",
  "Ventas para cargar", "Leer las planillas", "Armar las filas", "Cargar en la planilla", "Ver el stock", "Armar el detalle",
  "¿Te avisamos?",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Te avisamos?": salidas(a("Avisarte el stock"), a("Registrar en el historial")),
  "Avisarte el stock": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Ventas de Mercado Libre a tu planilla", nodos, connections);
