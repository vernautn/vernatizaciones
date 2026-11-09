// Genera n8n/templates/recompra.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/recompra/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de ventas →
// arma a quién le toca volver a comprar qué (por el ciclo de cada producto) →
// descarta lo ya recordado → un mail por cliente → Historial, con las claves
// de lo que salió.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, cred, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial, nodoPedirBajas, nodosPlanilla, reintentar,
  salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "recompra.json");

const constructor = armador(aqui, {
  prefijoNodos: "3e8f2a61-9b4c-4d7e-a5f3",
  prefijoCondiciones: "d7b1e5c9-6a4f-4c2d-b9e8",
  prefijoAsignaciones: "a5c9f3d1-7e2b-4f8a-c6d4",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaVentas.id%%", "string"],
    ["gid", "%%config.planillaVentas.gid%%", "string"],
    ["ciclos", "%%config.ciclos%%", "string"],
    ["diasAntes", "%%config.diasAntes%%", "number"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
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
  codigoNodo("Qué recordar", 1200, "que-recordar.js"),
  si("¿Hay a quién recordarle?", 1440, "={{ $json.recordatorios.length > 0 }}"),
  nodo("Filtrar los ya recordados", "n8n-nodes-base.httpRequest", 4.2, 1680,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('Qué recordar').first().json.ids }}" }),
    { ...reintentar, y: 0 }),
  // Mails promocionales: el link de baja de cada uno y sin los que se dieron de baja.
  nodoPedirBajas(nodo, 1800, "$('Qué recordar').first().json.recordatorios.map((r) => r.mail)", { y: -150 }),
  codigoNodo("Un mail por cliente", 1920, "un-mail-por-cliente.js", false, { y: 0 }),
  nodo("Mandar los recordatorios", "n8n-nodes-base.gmail", 2.1, 2160,
    mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta al día siguiente).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 0 }),
  codigoNodo("Resultado de los envíos", 2400, "resultado-envios.js", false, { y: 0 }),
  codigoNodo("Armar el detalle", 2640, "armar-detalle.js"),
  nodoHistorial(nodo, 2880, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de ventas", "Elegir la pestaña", "Leer las ventas", "Qué recordar",
  "¿Hay a quién recordarle?",
]);
enCadena(connections, [
  "Filtrar los ya recordados", "Pedir las bajas", "Un mail por cliente", "Mandar los recordatorios", "Resultado de los envíos", "Armar el detalle",
  "Registrar en el historial",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay a quién recordarle?": salidas(a("Filtrar los ya recordados"), a("Armar el detalle")),
});

escribirPlantilla(destino, "Recordatorio de recompra", nodos, connections);
