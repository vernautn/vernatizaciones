// Genera n8n/templates/programa-puntos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (y en ../mails-a-clientes): se
// prueba con probar.mjs y se regenera con:
//   node n8n/fuentes/programa-puntos/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de ventas y la
// de puntos → calcula los puntos de cada cliente → los anota en tu planilla
// (en un solo pedido) → a los que llegaron al premio, un mail (una vez por
// premio, con el link de baja) → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, armador, config, cred, cuerpoJson, enCadena, escribirPlantilla, google, nodoEjecutarAhora, nodoHistorial, nodoLeerPlanillas,
  nodosMailsAClientes, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "programa-puntos.json");

const constructor = armador(aqui, {
  prefijoNodos: "9a3f6d21-5c8e-4b1f-d7a4",
  prefijoCondiciones: "e1c9b4f7-2a5d-4c8e-b3a6",
  prefijoAsignaciones: "f4d2e8b1-6c3a-4d9f-a5e2",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planilla", "%%config.planillaPuntos.id%%", "string"],
    ["gid", "%%config.planillaPuntos.gid%%", "string"],
    ["ventas", "%%config.planillaVentas.id%%", "string"],
    ["ventasGid", "%%config.planillaVentas.gid%%", "string"],
    ["pesosPorPunto", "%%config.pesosPorPunto%%", "number"],
    ["desdeCuando", "%%config.desdeCuando%%", "string"],
    ["desde", "%%automatizacion.desde%%", "number"],
    ["puntosPremio", "%%config.puntosPremio%%", "number"],
    ["premio", "%%config.premio%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("A quiénes escribirles", 960, "a-quienes-escribirles.js"),
  si("¿Hay que anotar?", 1200, "={{ $json.hayQueAnotar }}"),
  nodo("Anotar los puntos", "n8n-nodes-base.httpRequest", 4.2, 1440,
    google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
      ...cuerpoJson("={{ JSON.stringify($('A quiénes escribirles').first().json.cuerpo) }}"),
    }),
    // Si falla, el Historial lo dice y se vuelve a calcular mañana (los avisos igual salen).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 0 }),
);
// Mails promocionales: con el link de baja y sin los que se dieron de baja.
const mails = nodosMailsAClientes(constructor, { x: 1680, despues: "Armar el detalle", promocional: true });
nodos.push(...mails.nodos, codigoNodo("Armar el detalle", 2880, "armar-detalle.js"), nodoHistorial(nodo, 3120, {}, { claves: "={{ $json.claves }}" }));

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
  ...mails.connections,
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "A quiénes escribirles", "¿Hay que anotar?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay que anotar?": salidas(a("Anotar los puntos"), a("¿Hay a quién escribirle?")),
  "Anotar los puntos": salidas(a("¿Hay a quién escribirle?")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Programa de puntos", nodos, connections);
