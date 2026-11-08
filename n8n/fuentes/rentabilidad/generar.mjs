// Genera n8n/templates/rentabilidad.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/rentabilidad/generar.mjs
//
// Recorrido: el día 1 de cada mes, a la hora elegida (o con «Probar ahora»),
// lee las ventas y los costos → la rentabilidad de cada producto en el mes
// anterior → si hubo ventas, un mail para vos → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, cred, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial, nodoLeerPlanillas,
  reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "rentabilidad.json");

const constructor = armador(aqui, {
  prefijoNodos: "7d3a9f26-1b5e-4c8d-e4b9",
  prefijoCondiciones: "b2e8f5c1-6a4d-4f7b-c3d8",
  prefijoAsignaciones: "c6a1d9e7-8b3f-4e2c-a5f1",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("El 1 de cada mes", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "months", monthsInterval: 1, triggerAtDayOfMonth: 1, triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planillaVentas", "%%config.planillaVentas.id%%", "string"],
    ["gidVentas", "%%config.planillaVentas.gid%%", "string"],
    ["planillaCostos", "%%config.planillaCostos.id%%", "string"],
    ["gidCostos", "%%config.planillaCostos.gid%%", "string"],
    ["margenMinimo", "%%config.margenMinimo%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("Calcular la rentabilidad", 960, "calcular.js"),
  si("¿Hubo ventas?", 1200, "={{ $json.hayVentas }}"),
  nodo("Mandarte el reporte", "n8n-nodes-base.gmail", 2.1, 1440,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail, y: 0 }),
  nodoHistorial(nodo, 1680, {}, {
    resultado: "={{ $('Calcular la rentabilidad').first().json.resultado }}",
    detalle: "={{ $('Calcular la rentabilidad').first().json.detalle }}",
  }),
);

const connections = {
  "El 1 de cada mes": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "Calcular la rentabilidad", "¿Hubo ventas?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hubo ventas?": salidas(a("Mandarte el reporte"), a("Registrar en el historial")),
  "Mandarte el reporte": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Rentabilidad por producto", nodos, connections);
