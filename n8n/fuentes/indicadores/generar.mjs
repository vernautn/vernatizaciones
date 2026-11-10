// Genera n8n/templates/indicadores.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/indicadores/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de ventas (y la
// de gastos y la de costos, si las elegiste) → calcula los números del
// negocio hasta ayer → los guarda en la web (pantalla «Indicadores») →
// descarta los avisos ya mandados → un mail si ayer fue un día raro o se llegó
// al objetivo → Historial. Solo lee las planillas.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, enCadena, escribirPlantilla, mail, nodoEjecutarAhora, nodoHistorial, nodoLeerPlanillas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "indicadores.json");

const constructor = armador(aqui, {
  prefijoNodos: "6a1d8e3f-9c4b-4a7d-b2f5",
  prefijoCondiciones: "f3b9c6e1-7a2d-4e8b-a4c9",
  prefijoAsignaciones: "c8e2a5d9-4f7b-4c1e-9d6a",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Todos los días a la hora elegida", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ triggerAtHour: "%%config.hora.numero%%" }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["ventas", "%%config.planillaVentas.id%%", "string"],
    ["ventasGid", "%%config.planillaVentas.gid%%", "string"],
    ["gastos", "%%config.planillaGastos.id%%", "string"],
    ["gastosGid", "%%config.planillaGastos.gid%%", "string"],
    ["costos", "%%config.planillaCostos.id%%", "string"],
    ["costosGid", "%%config.planillaCostos.gid%%", "string"],
    ["objetivoMensual", "%%config.objetivoMensual%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  codigoNodo("Calcular", 960, "calcular.js"),
  // Si la web no contesta, el Historial lo dice y mañana se vuelve a guardar (los avisos salen igual).
  nodo("Guardar los indicadores", "n8n-nodes-base.httpRequest", 4.2, 1200,
    alWeb("%%motor.indicadoresUrl%%", { automatizacion_id: "%%automatizacion.id%%", datos: "={{ JSON.stringify($json.indicadores) }}" }),
    { ...reintentar, onError: "continueRegularOutput" }),
  si("¿Hay algo para avisar?", 1440, "={{ $('Calcular').first().json.ids !== '' }}"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1680,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $('Calcular').first().json.ids }}" }),
    { ...reintentar, y: 0 }),
  codigoNodo("Armar el aviso", 1920, "armar-aviso.js", false, { y: 0 }),
  si("¿Hay novedades?", 2160, "={{ !$json.nada }}", { y: 0 }),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 2400,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla, las claves no se marcan: mañana se vuelve a avisar.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 0 }),
  codigoNodo("Armar el detalle", 2640, "armar-detalle.js"),
  nodoHistorial(nodo, 2880, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Todos los días a la hora elegida": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "Calcular", "Guardar los indicadores", "¿Hay algo para avisar?"]);
enCadena(connections, ["Filtrar los ya avisados", "Armar el aviso", "¿Hay novedades?"]);
enCadena(connections, ["Avisarte", "Armar el detalle", "Registrar en el historial"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay algo para avisar?": salidas(a("Filtrar los ya avisados"), a("Armar el detalle")),
  "¿Hay novedades?": salidas(a("Avisarte"), a("Armar el detalle")),
});

escribirPlantilla(destino, "Indicadores del negocio", nodos, connections);
