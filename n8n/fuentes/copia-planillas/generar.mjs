// Genera n8n/templates/copia-planillas.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/copia-planillas/generar.mjs
//
// Recorrido: todos los días a la hora elegida le pide a la web las planillas
// de la empresa (/api/n8n/planillas, con la copia de cada una si ya tiene) →
// lee cada planilla entera (datos y fórmulas) → crea su copia la primera vez
// («Copia de seguridad · <nombre>», en el Drive de la cuenta conectada) o abre
// la que ya tiene → deja la copia igual a la original en un solo pedido →
// vuelve a leer la copia y la compara pestaña por pestaña (verificación) →
// anota las copias en la web (/api/n8n/copias) → Historial. Google guarda las
// versiones anteriores de cada copia en su historial de versiones.
//
// Cada pedido sigue aunque falle (continueRegularOutput): una planilla rota no
// frena a las demás, y los items quedan en el mismo orden en todos los nodos.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, consulta, cred, cuerpoJson, enCadena, escribirPlantilla, google, nodoEjecutarAhora, nodoHistorial,
  reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "copia-planillas.json");

const constructor = armador(aqui, {
  prefijoNodos: "6d1e4f83-2b5c-4f9a-8e7b",
  prefijoCondiciones: "d4b8f2c6-3e1a-4d5b-c9f7",
  prefijoAsignaciones: "a1c5d7e3-8b2f-4e6c-9a3d",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;
const seguir = { ...reintentar, credentials: cred.sheets, onError: "continueRegularOutput" };
const API = "https://sheets.googleapis.com/v4/spreadsheets";
// La copia de este item, si se pudo armar (si no, un id que no existe: el pedido falla y se sigue).
const copiaDe = (ref) => `(${ref}.copiaId && !${ref}.error ? ${ref}.copiaId : 'sin-copia')`;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [["empresa", "%%empresa.nombre%%", "string"]], { y: 100 }),
];
fila(100);
nodos.push(
  nodo("Planillas a copiar", "n8n-nodes-base.httpRequest", 4.2, 480,
    alWeb("%%motor.planillasUrl%%", { automatizacion_id: "%%automatizacion.id%%" }), reintentar),
  si("¿Hay planillas para copiar?", 720, "={{ ($json.planillas ?? []).length > 0 }}"),
  codigoNodo("Una por planilla", 960, "una-por-planilla.js"),
  nodo("Leer la planilla", "n8n-nodes-base.httpRequest", 4.2, 1200,
    google("sheets", "GET", `={{ '${API}/' + $json.id }}`, {
      ...consulta({
        includeGridData: "true",
        fields:
          "properties(title,locale,timeZone),sheets(properties(sheetId,title,sheetType,gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)),data(rowData(values(userEnteredValue))))",
      }),
    }), seguir),
  codigoNodo("Preparar la copia", 1440, "preparar-copia.js"),
  // La primera vez se crea la copia; después se abre la que ya está: un batchUpdate que le pone el
  // nombre (por si cambió el de la original) y devuelve sus pestañas.
  nodo("Crear o abrir la copia", "n8n-nodes-base.httpRequest", 4.2, 1680,
    google("sheets", "POST",
      `={{ $json.error ? '${API}/sin-planilla:batchUpdate' : $json.copiaId ? '${API}/' + $json.copiaId + ':batchUpdate' : '${API}' }}`,
      cuerpoJson(
        "={{ JSON.stringify($json.copiaId ? { requests: [{ updateSpreadsheetProperties: { properties: { title: 'Copia de seguridad · ' + $json.titulo }, fields: 'title' } }], includeSpreadsheetInResponse: true } : { properties: Object.assign({ title: 'Copia de seguridad · ' + $json.titulo }, $json.formato && $json.formato.locale ? $json.formato : {}) }) }}",
      )), seguir),
  codigoNodo("Armar los cambios", 1920, "armar-cambios.js"),
  nodo("Copiar los datos", "n8n-nodes-base.httpRequest", 4.2, 2160,
    google("sheets", "POST", `={{ '${API}/' + ${copiaDe("$json")} + ':batchUpdate' }}`,
      cuerpoJson("={{ JSON.stringify({ requests: $json.requests }) }}")), seguir),
  nodo("Leer la copia", "n8n-nodes-base.httpRequest", 4.2, 2400,
    google("sheets", "GET", `={{ '${API}/' + ${copiaDe("$('Armar los cambios').item.json")} }}`, {
      ...consulta({
        includeGridData: "true",
        fields: "sheets(properties(title,sheetType),data(rowData(values(userEnteredValue))))",
      }),
    }), seguir),
  codigoNodo("Verificar las copias", 2640, "verificar.js"),
  nodo("Anotar las copias", "n8n-nodes-base.httpRequest", 4.2, 2880,
    alWeb("%%motor.copiasUrl%%", { automatizacion_id: "%%automatizacion.id%%", copias: "={{ $json.copias }}" }), reintentar),
  codigoNodo("Armar el detalle", 3120, "armar-detalle.js"),
  nodoHistorial(nodo, 3360),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Planillas a copiar", "¿Hay planillas para copiar?"]);
enCadena(connections, [
  "Una por planilla", "Leer la planilla", "Preparar la copia", "Crear o abrir la copia", "Armar los cambios",
  "Copiar los datos", "Leer la copia", "Verificar las copias", "Anotar las copias", "Armar el detalle",
  "Registrar en el historial",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay planillas para copiar?": salidas(a("Una por planilla"), a("Armar el detalle")),
});

escribirPlantilla(destino, "Copia de seguridad de tus planillas", nodos, connections);
