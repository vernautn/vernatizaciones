// Genera n8n/templates/venta-cruzada.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/venta-cruzada/generar.mjs
//
// Recorrido: cada lunes a la hora elegida lee la planilla de ventas → busca
// qué productos compran juntos los mismos clientes y qué le podrías ofrecer a
// cada uno → si hay ideas, un mail para vos → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, cred, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial, nodosPlanilla, reintentar,
  salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "venta-cruzada.json");

const constructor = armador(aqui, {
  prefijoNodos: "5f9a3b72-1c6d-4e8f-b4a6",
  prefijoCondiciones: "e8c2f6d1-7b5a-4d3e-c1f9",
  prefijoAsignaciones: "b6d1a4e8-3f9c-4a5b-d2e7",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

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
  ...nodosPlanilla(constructor, {
    x: 480,
    leer: "Leer la planilla de ventas",
    datos: "Leer las ventas",
    pestania: "../pago-mercadopago-venta/elegir-pestania.js",
  }),
  codigoNodo("Buscar ideas", 1200, "ideas.js"),
  si("¿Hay ideas?", 1440, "={{ $json.hayIdeas }}"),
  nodo("Mandarte las ideas", "n8n-nodes-base.gmail", 2.1, 1680,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail, y: 0 }),
  nodoHistorial(nodo, 1920, {}, {
    resultado: "={{ $('Buscar ideas').first().json.resultado }}",
    detalle: "={{ $('Buscar ideas').first().json.detalle }}",
  }),
);

const connections = {
  "Cada lunes": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de ventas", "Elegir la pestaña", "Leer las ventas", "Buscar ideas", "¿Hay ideas?",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay ideas?": salidas(a("Mandarte las ideas"), a("Registrar en el historial")),
  "Mandarte las ideas": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Ideas de venta cruzada", nodos, connections);
