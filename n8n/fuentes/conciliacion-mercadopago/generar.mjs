// Genera n8n/templates/conciliacion-mercadopago.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/conciliacion-mercadopago/generar.mjs
//
// Recorrido: cada lunes a la hora elegida lee la planilla de ventas → busca los
// pagos de Mercado Pago de los últimos 45 días → cruza los cobros con la
// planilla, suma la última semana y la plata por acreditar → un mail → Historial.
// La planilla se lee antes que los pagos: la búsqueda devuelve una página por
// item y así la planilla se lee una sola vez.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, cred, enCadena, escribirPlantilla, mail, nodoBuscarPagosMP, nodoEjecutarAhora, nodoHistorial,
  nodosPlanilla, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "conciliacion-mercadopago.json");

const constructor = armador(aqui, {
  prefijoNodos: "7e2f5a94-3c6d-4a1b-9f8c",
  prefijoCondiciones: "e5c9a3d7-4f2b-4e6c-a1d8",
  prefijoAsignaciones: "b2d6e8f4-9c3a-4f7d-8b4e",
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
    ["cuenta", "%%mercadopago.cuenta%%", "string"],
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
  codigoNodo("Armar la búsqueda", 1200, "armar-busqueda.js"),
  nodoBuscarPagosMP(nodo, {
    nombre: "Buscar los pagos",
    x: 1440,
    paginas: 20,
    consulta: {
      range: "date_created",
      begin_date: "={{ $json.desde }}",
      end_date: "NOW",
      sort: "date_created",
      criteria: "desc",
    },
  }),
  codigoNodo("Conciliar", 1680, "conciliar.js"),
  nodo("Mandarte la conciliación", "n8n-nodes-base.gmail", 2.1, 1920,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail }),
  nodoHistorial(nodo, 2160, {}, {
    resultado: "={{ $('Conciliar').first().json.resultado }}",
    detalle: "={{ $('Conciliar').first().json.detalle }}",
  }),
);

const connections = {
  "Cada lunes": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Leer la planilla de ventas", "Elegir la pestaña", "Leer las ventas", "Armar la búsqueda",
  "Buscar los pagos", "Conciliar", "Mandarte la conciliación", "Registrar en el historial",
]);

escribirPlantilla(destino, "Conciliación semanal de Mercado Pago", nodos, connections);
