// Genera n8n/templates/referidos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/referidos/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de ventas (y la
// de contactos del formulario, si la configuraste) → busca los clientes que
// llegaron recomendados («Recomendado por») y ya compraron → descarta lo ya
// avisado → un aviso para vos con el beneficio que le toca a cada uno y, si
// elegiste, un mail de agradecimiento a quien recomendó → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial, nodoLeerPlanillas,
  nodosMailsAClientes, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "referidos.json");

const constructor = armador(aqui, {
  prefijoNodos: "8d4f1b62-3e7a-4c9d-b2f5",
  prefijoCondiciones: "f6c2a9e4-1b8d-4d3f-a5e7",
  prefijoAsignaciones: "2a9e5c83-7f1d-4b6a-c8e3",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planillaVentas", "%%config.planillaVentas.id%%", "string"],
    ["gidVentas", "%%config.planillaVentas.gid%%", "string"],
    ["planillaContactos", "%%config.planillaContactos.id%%", "string"],
    ["gidContactos", "%%config.planillaContactos.gid%%", "string"],
    ["beneficio", "%%config.beneficio%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["escribirAlReferidor", "%%config.escribirAlReferidor%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("Buscar los referidos", 960, "buscar-referidos.js"),
  si("¿Hay recomendaciones nuevas?", 1200, "={{ $json.ids !== '' }}"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1440,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    { ...reintentar, y: 0 }),
  codigoNodo("A quiénes escribirles", 1680, "a-quienes-escribirles.js", false, { y: 0 }),
  si("¿Hay que avisarte?", 1920, "={{ $json.aviso !== null }}", { y: 0 }),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 2160,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $('A quiénes escribirles').first().json.aviso.asunto }}",
      "={{ $('A quiénes escribirles').first().json.aviso.texto }}"),
    // Si falla, se sigue (los agradecimientos no dependen de este) y se reintenta en la vuelta siguiente.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: -100 }),
);
// Mails promocionales: con el link de baja y sin los que se dieron de baja.
const mails = nodosMailsAClientes(constructor, { x: 2400, despues: "Armar el detalle", promocional: true });
nodos.push(
  ...mails.nodos,
  codigoNodo("Armar el detalle", 3600, "armar-detalle.js"),
  nodoHistorial(nodo, 3840, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
  ...mails.connections,
};
enCadena(connections, [
  "Datos de la configuración", "Planillas a leer", "Leer las planillas", "Buscar los referidos", "¿Hay recomendaciones nuevas?",
]);
enCadena(connections, ["Filtrar los ya avisados", "A quiénes escribirles", "¿Hay que avisarte?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no (sin nada nuevo, no se anota en el Historial).
  "¿Hay recomendaciones nuevas?": salidas(a("Filtrar los ya avisados")),
  "¿Hay que avisarte?": salidas(a("Avisarte"), a("¿Hay a quién escribirle?")),
  "Avisarte": salidas(a("¿Hay a quién escribirle?")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Programa de referidos", nodos, connections);
