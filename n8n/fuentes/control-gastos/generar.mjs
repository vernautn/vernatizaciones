// Genera n8n/templates/control-gastos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/control-gastos/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de gastos (y la
// de órdenes de compra, la de precios y la de presupuesto, si las elegiste) →
// busca facturas repetidas, facturas que no coinciden con su orden, precios
// que subieron y el presupuesto del mes → anota en las órdenes y en el
// presupuesto (nunca en la de gastos) → descarta lo que ya te avisó → un
// mail con lo nuevo → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora, nodoHistorial,
  nodoLeerPlanillas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "control-gastos.json");

const constructor = armador(aqui, {
  prefijoNodos: "c7e4a1f9-3b6d-4e2a-9f5c",
  prefijoCondiciones: "a2d8f6b3-7e1c-4b9a-8d4f",
  prefijoAsignaciones: "e9b3c5d7-1f4a-4c6e-b8a2",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const anotar = (name, x, planilla, cuerpo) =>
  nodo(name, "n8n-nodes-base.httpRequest", 4.2, x,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config(planilla)} + '/values:batchUpdate' }}`, {
      ...cuerpoJson(`={{ JSON.stringify($('Qué revisar').first().json.${cuerpo}) }}`),
    }),
    // Si falla, el Historial lo dice (y mañana se vuelve a intentar); los avisos salen igual.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 300 });

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["gastos", "%%config.planillaGastos.id%%", "string"],
    ["gastosGid", "%%config.planillaGastos.gid%%", "string"],
    ["ordenes", "%%config.planillaOrdenes.id%%", "string"],
    ["ordenesGid", "%%config.planillaOrdenes.gid%%", "string"],
    ["precios", "%%config.planillaPrecios.id%%", "string"],
    ["preciosGid", "%%config.planillaPrecios.gid%%", "string"],
    ["presupuesto", "%%config.planillaPresupuesto.id%%", "string"],
    ["presupuestoGid", "%%config.planillaPresupuesto.gid%%", "string"],
    ["tolerancia", "%%config.tolerancia%%", "string"],
    ["aumento", "%%config.aumento%%", "string"],
    ["avisoPresupuesto", "%%config.avisoPresupuesto%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("Qué revisar", 960, "que-revisar.js"),
  si("¿Anotar en las órdenes?", 1200, "={{ $json.ordenes.hayQueAnotar }}"),
  anotar("Anotar en las órdenes", 1440, "ordenes", "ordenes.cuerpo"),
  si("¿Anotar en el presupuesto?", 1680, "={{ $('Qué revisar').first().json.presupuesto.hayQueAnotar }}"),
  anotar("Anotar en el presupuesto", 1920, "presupuesto", "presupuesto.cuerpo"),
  si("¿Hay algo para avisar?", 2160, "={{ $('Qué revisar').first().json.ids !== '' }}"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 2400,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('Qué revisar').first().json.ids }}" }),
    { ...reintentar, y: 300 }),
  codigoNodo("Armar el aviso", 2640, "armar-aviso.js", false, { y: 300 }),
  si("¿Hay novedades?", 2880, "={{ !$json.nada }}", { y: 300 }),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 3120,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla, las claves no se marcan: mañana se vuelve a avisar.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 300 }),
  codigoNodo("Armar el detalle", 3360, "armar-detalle.js"),
  nodoHistorial(nodo, 3600, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "Qué revisar", "¿Anotar en las órdenes?"]);
enCadena(connections, ["Filtrar los ya avisados", "Armar el aviso", "¿Hay novedades?"]);
enCadena(connections, ["Avisarte", "Armar el detalle", "Registrar en el historial"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Anotar en las órdenes?": salidas(a("Anotar en las órdenes"), a("¿Anotar en el presupuesto?")),
  "Anotar en las órdenes": salidas(a("¿Anotar en el presupuesto?")),
  "¿Anotar en el presupuesto?": salidas(a("Anotar en el presupuesto"), a("¿Hay algo para avisar?")),
  "Anotar en el presupuesto": salidas(a("¿Hay algo para avisar?")),
  "¿Hay algo para avisar?": salidas(a("Filtrar los ya avisados"), a("Armar el detalle")),
  "¿Hay novedades?": salidas(a("Avisarte"), a("Armar el detalle")),
});

escribirPlantilla(destino, "Control de gastos", nodos, connections);
