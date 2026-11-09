// Genera n8n/templates/clientes-inactivos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (y en ../mails-a-clientes): se
// prueba con probar.mjs y se regenera con:
//   node n8n/fuentes/clientes-inactivos/generar.mjs
//
// Recorrido: cada lunes a la hora elegida lee la planilla de ventas → los
// clientes que esta semana pasaron los «días» sin comprar → (si hay) te manda
// la lista → si cargaste un mensaje para ellos, le escribe a cada uno (sin
// repetir) → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, cred, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial, nodosMailsAClientes,
  nodosPlanilla, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "clientes-inactivos.json");

const constructor = armador(aqui, {
  prefijoNodos: "8f3c6a52-1d9e-4b7c-a4e6",
  prefijoCondiciones: "d2b7e4a9-6c1f-4e3b-8a5d",
  prefijoAsignaciones: "9a4f7c26-5e2b-4d8a-b1e3",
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
    ["dias", "%%config.dias%%", "number"],
    ["criterio", "%%config.criterio%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  ...nodosPlanilla(constructor, { x: 480, leer: "Leer la planilla de ventas", datos: "Leer las ventas" }),
  codigoNodo("A quiénes escribirles", 1200, "a-quienes-escribirles.js"),
  si("¿Dejó de comprar alguno?", 1440, "={{ $json.nuevos.length > 0 }}"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 1680,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $('A quiénes escribirles').first().json.aviso.asunto }}",
      "={{ $('A quiénes escribirles').first().json.aviso.texto }}"),
    { ...reintentar, credentials: cred.gmail, y: 0 }),
);
// Mails promocionales: con el link de baja y sin los que se dieron de baja.
const mails = nodosMailsAClientes(constructor, { x: 1920, despues: "Armar el detalle", promocional: true });
nodos.push(
  ...mails.nodos,
  codigoNodo("Armar el detalle", 3120, "armar-detalle.js"),
  nodoHistorial(nodo, 3360, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada lunes": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
  ...mails.connections,
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de ventas", "Elegir la pestaña", "Leer las ventas", "A quiénes escribirles",
  "¿Dejó de comprar alguno?",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Dejó de comprar alguno?": salidas(a("Avisarte"), a("Armar el detalle")),
  "Avisarte": salidas(a("¿Hay a quién escribirle?")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Clientes que dejaron de comprar", nodos, connections);
