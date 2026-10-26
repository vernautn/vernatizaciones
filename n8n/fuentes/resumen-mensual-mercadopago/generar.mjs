// Genera n8n/templates/resumen-mensual-mercadopago.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/resumen-mensual-mercadopago/generar.mjs
//
// Recorrido: el 1 de cada mes a las 9 busca en Mercado Pago los pagos del mes
// pasado → calcula el resumen → mail → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, cred, enCadena, escribirPlantilla, mail, nodoBuscarPagosMP, nodoEjecutarAhora, nodoHistorial,
  reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "resumen-mensual-mercadopago.json");

const { nodo, fila, codigoNodo, datos } = armador(aqui, {
  prefijoNodos: "2e9d4b16-8c3a-4e7f-a6b1",
  prefijoCondiciones: "b8f2d5a3-4c9e-4b1d-8f7c",
  prefijoAsignaciones: "4f1c7e89-3b6a-4d2c-a8e5",
});

const nodos = [
  nodo("El 1 de cada mes", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "months", monthsInterval: 1, triggerAtDayOfMonth: 1, triggerAtHour: 9 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["cuenta", "%%mercadopago.cuenta%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Armar el período", 480, "armar-periodo.js"),
  // Sin filtrar por estado: así también se ven las devoluciones del mes.
  nodoBuscarPagosMP(nodo, {
    nombre: "Buscar los pagos del mes",
    x: 720,
    consulta: {
      range: "date_approved",
      begin_date: "={{ $json.desde }}",
      end_date: "={{ $json.hasta }}",
      sort: "date_approved",
      criteria: "asc",
    },
    paginas: 40,
  }),
  codigoNodo("Calcular el resumen", 960, "calcular-resumen.js"),
  nodo("Mandar el resumen", "n8n-nodes-base.gmail", 2.1, 1200,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail }),
  nodoHistorial(nodo, 1440, {}, {
    resultado: "={{ $('Calcular el resumen').first().json.resultado }}",
    detalle: "={{ $('Calcular el resumen').first().json.detalle }}",
  }),
);

const connections = {
  "El 1 de cada mes": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Armar el período", "Buscar los pagos del mes", "Calcular el resumen", "Mandar el resumen",
  "Registrar en el historial",
]);

escribirPlantilla(destino, "Resumen mensual de Mercado Pago", nodos, connections);
