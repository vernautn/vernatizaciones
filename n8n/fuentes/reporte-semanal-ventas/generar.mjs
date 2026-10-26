// Genera n8n/templates/reporte-semanal-ventas.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/reporte-semanal-ventas/generar.mjs
//
// Recorrido: cada lunes a la hora elegida lee la planilla de ventas → calcula
// la semana pasada contra la anterior → Gemini escribe un comentario (si
// falla, el reporte sale igual, sin comentario) → mail → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial,
  nodosPlanilla, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "reporte-semanal-ventas.json");
// Gemini (API generateContent): el mismo modelo que las demás.
const MODELO_IA = "gemini-3.1-flash-lite";

const constructor = armador(aqui, {
  prefijoNodos: "7e4b2c91-3a6d-4f8b-c2d5",
  prefijoCondiciones: "f6c1a8e4-9b3d-4e7a-a2f9",
  prefijoAsignaciones: "3d8a5f62-1c7e-4b9d-9e4b",
});
const { nodo, fila, codigoNodo, datos } = constructor;

const nodos = [
  nodo("Cada lunes", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "weeks", weeksInterval: 1, triggerAtDay: [1], triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaVentas.id%%", "string"],
    ["gid", "%%config.planillaVentas.gid%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, { x: 480, leer: "Leer la planilla de ventas", datos: "Leer las ventas" }),
  codigoNodo("Calcular la semana", 1200, "calcular-semana.js"),
  codigoNodo("Armar el pedido", 1440, "armar-pedido.js"),
  nodo("Escribir el comentario con IA", "n8n-nodes-base.httpRequest", 4.2, 1680, {
    method: "POST",
    url: `https://generativelanguage.googleapis.com/v1beta/models/${MODELO_IA}:generateContent`,
    authentication: "genericCredentialType",
    genericAuthType: "httpHeaderAuth",
    ...cuerpoJson("={{ JSON.stringify($json.pedido) }}"),
    options: { timeout: 60000 },
  }, { ...reintentar, maxTries: 5, onError: "continueErrorOutput", credentials: cred.ia }),
  codigoNodo("Armar el mail", 1920, "armar-mail.js"),
  nodo("Mandar el reporte", "n8n-nodes-base.gmail", 2.1, 2160,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail }),
  nodoHistorial(nodo, 2400, {}, {
    resultado: "={{ $('Armar el mail').first().json.resultado }}",
    detalle: "={{ $('Armar el mail').first().json.detalle }}",
  }),
);

const connections = {
  "Cada lunes": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de ventas", "Elegir la pestaña", "Leer las ventas", "Calcular la semana",
  "Armar el pedido", "Escribir el comentario con IA",
]);
Object.assign(connections, {
  // Nodos con «continueErrorOutput»: salida 0 = bien, salida 1 = error (el reporte sale igual).
  "Escribir el comentario con IA": salidas(a("Armar el mail"), a("Armar el mail")),
  "Armar el mail": salidas(a("Mandar el reporte")),
  "Mandar el reporte": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Reporte semanal de ventas con IA", nodos, connections);
