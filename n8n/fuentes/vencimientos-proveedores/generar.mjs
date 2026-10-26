// Genera n8n/templates/vencimientos-proveedores.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/vencimientos-proveedores/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de gastos → qué
// vence hoy, en los próximos días o ya venció sin pagar → (si hay algo) un
// aviso → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, cred, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial, nodosPlanilla,
  reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "vencimientos-proveedores.json");

const constructor = armador(aqui, {
  prefijoNodos: "1c5e8b37-4f2a-4d6e-9b8c",
  prefijoCondiciones: "a7d3f1b8-2e6c-4a9d-b5e2",
  prefijoAsignaciones: "6b9e3d14-7a5c-4f2e-8d6a",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaGastos.id%%", "string"],
    ["gid", "%%config.planillaGastos.gid%%", "string"],
    ["diasAntes", "%%config.diasAntes%%", "number"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, { x: 480, leer: "Leer la planilla de gastos", datos: "Leer los gastos" }),
  codigoNodo("Qué vence", 1200, "que-vence.js"),
  si("¿Hay algo para avisar?", 1440, "={{ $json.cantidad > 0 }}"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 1680,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail, y: 0 }),
  codigoNodo("Armar el detalle", 1920, "armar-detalle.js"),
  nodoHistorial(nodo, 2160),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de gastos", "Elegir la pestaña", "Leer los gastos", "Qué vence",
  "¿Hay algo para avisar?",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay algo para avisar?": salidas(a("Avisarte"), a("Armar el detalle")),
  "Avisarte": salidas(a("Armar el detalle")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Vencimientos a proveedores", nodos, connections);
