// Genera n8n/templates/precios-dolar.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/precios-dolar/generar.mjs
//
// Recorrido: todos los días a la hora elegida (o con «Probar ahora») pide la
// cotización del dólar elegido a dolarapi.com (pública, sin cuenta) → lee la
// planilla de precios → calcula los precios en pesos → si cambió algo, lo
// escribe en un solo pedido → si la empresa lo pidió (o la cotización parece
// un error), un mail → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, google, mail, nodoEjecutarAhora, nodoHistorial,
  nodoLeerPlanillas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "precios-dolar.json");

const constructor = armador(aqui, {
  prefijoNodos: "3b8e1f47-6c2a-4d9e-b5a8",
  prefijoCondiciones: "e9d4a2c6-1f7b-4a3e-8c5d",
  prefijoAsignaciones: "a4c7e1b9-2d5f-4e8a-b6c1",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const calculo = (campo) => `$('Calcular los precios').first().json.${campo}`;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planilla.id%%", "string"],
    ["gid", "%%config.planilla.gid%%", "string"],
    ["cotizacion", "%%config.cotizacion%%", "string"],
    ["umbral", "%%config.umbral%%", "string"],
    ["margen", "%%config.margen%%", "string"],
    ["redondeo", "%%config.redondeo%%", "string"],
    ["avisar", "%%config.avisar%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  // Fuente pública (sin cuenta ni clave). Solo se lee «venta».
  nodo("Pedir la cotización", "n8n-nodes-base.httpRequest", 4.2, 480, {
    method: "GET",
    url: `={{ 'https://dolarapi.com/v1/dolares/' + encodeURIComponent(${config("cotizacion")} || 'oficial') }}`,
    options: { timeout: 15000 },
  }, reintentar),
  codigoNodo("Planilla a leer", 720, "planilla-a-leer.js"),
  nodoLeerPlanillas(nodo, 960),
  codigoNodo("Calcular los precios", 1200, "calcular.js"),
  si("¿Hay precios para cambiar?", 1440, "={{ $json.hayCambios }}"),
  nodo("Escribir los precios", "n8n-nodes-base.httpRequest", 4.2, 1680,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson(`={{ JSON.stringify(${calculo("cuerpo")}) }}`),
    }),
    { ...reintentar, credentials: cred.sheets, y: 0 }),
  si("¿Te avisamos?", 1920, `={{ ${calculo("avisar")} }}`),
  nodo("Mandarte el aviso", "n8n-nodes-base.gmail", 2.1, 2160,
    mail(`={{ ${config("destinatarios")} }}`, `={{ ${calculo("asunto")} }}`, `={{ ${calculo("texto")} }}`),
    { ...reintentar, credentials: cred.gmail, y: 0 }),
  nodoHistorial(nodo, 2400, {}, {
    resultado: `={{ ${calculo("resultado")} }}`,
    detalle: `={{ ${calculo("detalle")} }}`,
  }),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Pedir la cotización", "Planilla a leer", "Leer las planillas", "Calcular los precios",
  "¿Hay precios para cambiar?",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay precios para cambiar?": salidas(a("Escribir los precios"), a("¿Te avisamos?")),
  "Escribir los precios": salidas(a("¿Te avisamos?")),
  "¿Te avisamos?": salidas(a("Mandarte el aviso"), a("Registrar en el historial")),
  "Mandarte el aviso": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Precios al día con el dólar", nodos, connections);
