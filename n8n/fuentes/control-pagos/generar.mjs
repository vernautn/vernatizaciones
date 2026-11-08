// Genera n8n/templates/control-pagos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/control-pagos/generar.mjs
//
// Recorrido: cada 30 minutos busca los pagos de Mercado Pago de los últimos 3
// días y los contracargos y reclamos de los últimos 30 → arma lo que hay que
// revisar (duplicados, contracargos, reclamos y señales de posible fraude) →
// descarta lo ya avisado → un mail → Historial, con las claves de lo avisado.
// Las búsquedas de contracargos y reclamos corren una sola vez (la primera
// devuelve una página por item).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, enCadena, escribirPlantilla, mail, nodoBuscarPagosMP, nodoEjecutarAhora, nodoHistorial,
  reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "control-pagos.json");

const constructor = armador(aqui, {
  prefijoNodos: "9b4c7d26-5e8f-4a3b-b1d2",
  prefijoCondiciones: "a7e2c5f9-6b4d-4e1a-c3f8",
  prefijoAsignaciones: "d4f8a1b6-2c5e-4b9f-8d6a",
});
const { nodo, fila, codigoNodo, datos } = constructor;
const busqueda = (fecha) => ({ begin_date: `={{ $('Armar la búsqueda').first().json.${fecha} }}`, end_date: "NOW" });

const nodos = [
  nodo("Cada 30 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 30 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["desde", "%%automatizacion.desde%%", "number"],
    ["cuenta", "%%mercadopago.cuenta%%", "string"],
    ["intentos", "%%config.intentos%%", "number"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Armar la búsqueda", 480, "armar-busqueda.js"),
  nodoBuscarPagosMP(nodo, {
    nombre: "Buscar los pagos",
    x: 720,
    consulta: { range: "date_created", ...busqueda("desde"), sort: "date_created", criteria: "desc" },
  }),
  nodoBuscarPagosMP(nodo, {
    nombre: "Buscar los contracargos",
    x: 960,
    paginas: 4,
    consulta: { status: "charged_back", range: "date_last_updated", ...busqueda("desdeReclamos"), sort: "date_last_updated", criteria: "desc" },
    extra: { executeOnce: true },
  }),
  nodoBuscarPagosMP(nodo, {
    nombre: "Buscar los reclamos",
    x: 1200,
    paginas: 4,
    consulta: { status: "in_mediation", range: "date_last_updated", ...busqueda("desdeReclamos"), sort: "date_last_updated", criteria: "desc" },
    extra: { executeOnce: true },
  }),
  codigoNodo("Qué revisar", 1440, "que-revisar.js", false, { executeOnce: true }),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1680,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    reintentar),
  codigoNodo("Qué avisar", 1920, "que-avisar.js"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 2160,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail }),
  nodoHistorial(nodo, 2400, {}, {
    resultado: "={{ $('Qué avisar').first().json.resultado }}",
    detalle: "={{ $('Qué avisar').first().json.detalle }}",
    claves: "={{ $('Qué avisar').first().json.claves }}",
  }),
);

const connections = {
  "Cada 30 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Armar la búsqueda", "Buscar los pagos", "Buscar los contracargos", "Buscar los reclamos",
  "Qué revisar", "Filtrar los ya avisados", "Qué avisar", "Avisarte", "Registrar en el historial",
]);

escribirPlantilla(destino, "Control de pagos", nodos, connections);
