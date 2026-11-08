// Genera n8n/templates/aviso-problemas.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/aviso-problemas/generar.mjs
//
// Recorrido: todos los días a la hora elegida le pide a la web cómo vienen las
// demás automatizaciones (/api/n8n/salud: fallas de las últimas 24 horas y lo
// que pide atención en el monitor) → si hay algo, un mail → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial, reintentar,
  salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "aviso-problemas.json");

const constructor = armador(aqui, {
  prefijoNodos: "4e8a2c61-9b3d-4f7a-8c5e",
  prefijoCondiciones: "b2f6d9a4-1c8e-4b3f-a7d5",
  prefijoAsignaciones: "8d3a5f17-6e2b-4c9a-b1f4",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  nodo("Revisar tus automatizaciones", "n8n-nodes-base.httpRequest", 4.2, 480,
    alWeb("%%motor.saludUrl%%", { automatizacion_id: "%%automatizacion.id%%" }), reintentar),
  codigoNodo("Armar el aviso", 720, "armar-aviso.js"),
  si("¿Hay algo para avisar?", 960, "={{ $json.cantidad > 0 }}"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 1200,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    { ...reintentar, credentials: cred.gmail, y: 0 }),
  codigoNodo("Armar el detalle", 1440, "armar-detalle.js"),
  nodoHistorial(nodo, 1680),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Revisar tus automatizaciones", "Armar el aviso", "¿Hay algo para avisar?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay algo para avisar?": salidas(a("Avisarte"), a("Armar el detalle")),
  "Avisarte": salidas(a("Armar el detalle")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Aviso de problemas en tus automatizaciones", nodos, connections);
