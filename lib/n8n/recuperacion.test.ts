// Pruebas de lib/n8n/recuperacion.ts (npm test). Usan las plantillas reales.
import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  avisoDeError,
  cambiaAlgo,
  decidirReintento,
  esPasajero,
  esperaDelEvento,
  esperaDelReintento,
  evaluarParametro,
  hizoCambios,
  nodoDeLaWeb,
  parametrosDelCuerpo,
  registrosSinAnotar,
  type CorridaNodo,
  type EjecucionConDatos,
  type NodoN8n,
} from "./recuperacion.ts";

const CARPETA = join(import.meta.dirname, "../../n8n/templates");
// Las compartidas (errores, mantenimiento) no son de una automatización.
const COMPARTIDAS = new Set(["avisar-errores.json", "mantenimiento.json"]);
const plantillas = readdirSync(CARPETA)
  .filter((f) => f.endsWith(".json") && !COMPARTIDAS.has(f))
  .map((f) => ({ archivo: f, ...(JSON.parse(readFileSync(join(CARPETA, f), "utf8")) as { nodes: NodoN8n[] }) }));
const nodo = (archivo: string, nombre: string) => {
  const n = plantillas.find((p) => p.archivo === archivo)?.nodes.find((x) => x.name === nombre);
  assert.ok(n, `${archivo}: no está «${nombre}»`);
  return n;
};

const corrida = (items: Record<string, unknown>[], previo?: string): CorridaNodo => ({
  executionStatus: "success",
  source: previo ? [{ previousNode: previo, previousNodeOutput: 0, previousNodeRun: 0 }] : [],
  data: { main: [items.map((json) => ({ json }))] },
});
const fallida = (previo: string, mensaje: string, itemIndex = 0): CorridaNodo => ({
  executionStatus: "error",
  source: [{ previousNode: previo, previousNodeOutput: 0, previousNodeRun: 0 }],
  error: { message: mensaje, context: { itemIndex } },
});
const ejecucion = (nodes: NodoN8n[], runData: Record<string, CorridaNodo[]>): EjecucionConDatos => ({
  id: "2075",
  workflowId: "wf1",
  mode: "trigger",
  status: "error",
  startedAt: "2026-11-07T12:00:00.000Z",
  workflowData: { nodes },
  data: { resultData: { runData } },
});

test("todas las plantillas anotan en el Historial con expresiones que se pueden recuperar", () => {
  let vistos = 0;
  for (const p of plantillas) {
    for (const n of p.nodes.filter((x) => nodoDeLaWeb(x) === "registro")) {
      vistos++;
      for (const parametro of parametrosDelCuerpo(n)) {
        const valor = evaluarParametro(parametro.value, { item: { json: {} }, runData: {}, ejecucionId: "1" });
        assert.notEqual(valor, undefined, `${p.archivo} · ${n.name} · ${parametro.name}: ${String(parametro.value)}`);
      }
    }
  }
  assert.ok(vistos >= 19, `solo encontré ${vistos} nodos de registro`);
});

test("recupera los registros que no llegaron, desde el item que falló", () => {
  const registrar = nodo("facturas-a-planilla.json", "Registrar en el historial");
  const original = ejecucion([registrar], {
    "Armar el detalle": [
      corrida([
        { resultado: "ok", detalle: "Factura A", mensajeId: "m1" },
        { resultado: "ok", detalle: "Factura B", mensajeId: "m2" },
        { resultado: "error", detalle: "Factura C", mensajeId: "m3" },
      ]),
    ],
    "Registrar en el historial": [fallida("Armar el detalle", "The service refused the connection - perhaps it is offline", 1)],
  });
  const cuerpos = registrosSinAnotar(original, "Registrar en el historial");
  assert.deepEqual(
    cuerpos?.map((c) => [c.resultado, c.detalle, c.clave, c.n8n_ejecucion_id]),
    [
      ["ok", "Factura B", "m2", "2075"],
      ["error", "Factura C", "m3", "2075"],
    ],
  );
  assert.equal(cuerpos?.[0].automatizacion_id, "%%automatizacion.id%%");
});

test("recupera los registros que leen otro nodo con $('…').first()", () => {
  const registrar = nodo("reporte-semanal-ventas.json", "Registrar en el historial");
  const original = ejecucion([registrar], {
    "Armar el mail": [corrida([{ resultado: "ok", detalle: "Semana del 2 al 8: $ 10.000" }])],
    "Mandar el reporte": [corrida([{ id: "gmail-1" }])],
    "Registrar en el historial": [fallida("Mandar el reporte", "connect ECONNREFUSED")],
  });
  const [cuerpo] = registrosSinAnotar(original, "Registrar en el historial") ?? [];
  assert.equal(cuerpo.resultado, "ok");
  assert.equal(cuerpo.detalle, "Semana del 2 al 8: $ 10.000");
});

test("sin los datos de la ejecución no inventa registros", () => {
  const registrar = nodo("resumen-diario.json", "Registrar en el historial");
  assert.equal(registrosSinAnotar(ejecucion([registrar], {}), "Registrar en el historial"), null);
  assert.equal(registrosSinAnotar({ ...ejecucion([registrar], {}), data: undefined }, "Registrar en el historial"), null);
  const rara = { ...registrar, parameters: { bodyParameters: { parameters: [{ name: "detalle", value: "={{ $json.a + 1 }}" }] } } };
  const original = ejecucion([rara], {
    "Armar el mail": [corrida([{ a: 1 }])],
    "Registrar en el historial": [fallida("Armar el mail", "ECONNREFUSED")],
  });
  assert.equal(registrosSinAnotar(original, "Registrar en el historial"), null);
});

test("lee el aviso del workflow de errores", () => {
  const disparador: NodoN8n = { name: "Cuando falla una automatización", type: "n8n-nodes-base.errorTrigger" };
  const aviso = avisoDeError(
    ejecucion([disparador], {
      "Cuando falla una automatización": [
        corrida([
          {
            execution: { id: "2075", mode: "trigger", lastNodeExecuted: "Filtrar las ya cargadas", error: { message: "The service refused the connection" } },
            workflow: { id: "6azQ2Qf0vKN3LYEJ", name: "Facturas" },
          },
        ]),
      ],
    }),
  );
  assert.deepEqual(aviso, {
    workflowId: "6azQ2Qf0vKN3LYEJ",
    ejecucionId: "2075",
    paso: "Filtrar las ya cargadas",
    error: "The service refused the connection",
    modo: "trigger",
  });
  assert.equal(avisoDeError(ejecucion([disparador], {})), null);
});

test("distingue los nodos que le hablan a la web", () => {
  assert.equal(nodoDeLaWeb(nodo("resumen-diario.json", "Registrar en el historial")), "registro");
  assert.equal(nodoDeLaWeb(nodo("facturas-a-planilla.json", "Filtrar las ya cargadas")), "web");
  assert.equal(nodoDeLaWeb(nodo("resumen-diario.json", "Leer planillas")), null);
  assert.equal(
    nodoDeLaWeb({ name: "x", type: "n8n-nodes-base.httpRequest", parameters: { url: "http://host.docker.internal:3000/api/n8n/ejecuciones" } }),
    "registro",
  );
});

test("sabe qué nodos de las plantillas cambian algo afuera", () => {
  const casos: [string, string, boolean][] = [
    ["resumen-diario.json", "Leer planillas", false],
    ["resumen-diario.json", "Escribir el resumen con IA", false],
    ["resumen-diario.json", "Mandar el mail", true],
    ["resumen-diario.json", "Registrar en el historial", true],
    ["saludo-cumpleanos.json", "Filtrar los ya enviados", false],
    ["facturas-a-planilla.json", "Guardar el PDF en Drive", true],
    ["facturas-a-planilla.json", "Cargar en la planilla", true],
    ["lista-clientes.json", "Contactos de los mensajes", false],
    ["reserva-turnos.json", "Agendar en tu calendario", true],
    ["aviso-problemas.json", "Revisar tus automatizaciones", false],
    ["aviso-problemas.json", "Avisarte", true],
  ];
  for (const [archivo, nombre, esperado] of casos) assert.equal(cambiaAlgo(nodo(archivo, nombre)), esperado, `${archivo} · ${nombre}`);
});

test("no repite una ejecución que ya había mandado o escrito algo", () => {
  const nodos = ["Leer planillas", "Armar el mail", "Mandar el mail"].map((n) => nodo("resumen-diario.json", n));
  const leyo = { "Leer planillas": [corrida([{ a: 1 }])] };
  // Falló al leer: no cambió nada.
  assert.equal(hizoCambios(ejecucion(nodos, { "Leer planillas": [fallida("x", "Service unavailable", 0)] })), false);
  // Falló al mandar el mail, sin que llegue el pedido: no cambió nada.
  assert.equal(hizoCambios(ejecucion(nodos, { ...leyo, "Mandar el mail": [fallida("Armar el mail", "The service is receiving too many requests from you (429)")] })), false);
  // Se cortó esperando la respuesta: pudo haberse mandado.
  assert.equal(hizoCambios(ejecucion(nodos, { ...leyo, "Mandar el mail": [fallida("Armar el mail", "The connection timed out")] })), true);
  // El mail salió y falló lo de después.
  assert.equal(hizoCambios(ejecucion(nodos, { ...leyo, "Mandar el mail": [corrida([{ id: "1" }])] })), true);
  // Sin datos, ante la duda, sí.
  assert.equal(hizoCambios({ ...ejecucion(nodos, {}), data: undefined }), true);
  // Un nodo que no está en el workflow: ante la duda, sí.
  assert.equal(hizoCambios(ejecucion(nodos, { Otro: [corrida([])] })), true);
});

test("separa los errores pasajeros de los que hay que arreglar", () => {
  for (const pasajero of [
    "The service refused the connection - perhaps it is offline",
    "The connection timed out, consider setting the 'Retry on Fail' option in the node settings",
    "The service was not able to process your request",
    "Service unavailable - try again later or consider setting this node to retry automatically",
    "The service is receiving too many requests from you",
    "Bad gateway - the service failed to handle your request",
    "socket hang up",
    "Request failed with status code 503",
  ]) {
    assert.equal(esPasajero(pasajero), true, pasajero);
  }
  for (const permanente of [
    "",
    "vz: Falta la planilla de ventas",
    'The credential "Gmail · Empresa B" needs to be reconnected.',
    "The resource you are requesting could not be found",
    "Forbidden - perhaps check your credentials?",
  ]) {
    assert.equal(esPasajero(permanente), false, permanente);
  }
});

test("reintenta solo las que corren por horario, por errores pasajeros", () => {
  const base = { frecuencia: "dia", aMano: true, hechos: 0, modo: "trigger", pasajero: true };
  assert.equal(decidirReintento(base), 600_000);
  assert.equal(decidirReintento({ ...base, frecuencia: "semana", hechos: 1, modo: "webhook" }), 1_800_000);
  assert.equal(decidirReintento({ ...base, hechos: 3 }), null, "ya se intentó tres veces");
  assert.equal(decidirReintento({ ...base, modo: "webhook" }), null, "una prueba a mano no se repite sola");
  assert.equal(decidirReintento({ ...base, modo: undefined }), null);
  assert.equal(decidirReintento({ ...base, pasajero: false }), null, "un error de configuración no se arregla solo");
  assert.equal(decidirReintento({ ...base, frecuencia: "minutos" }), null, "vuelve a correr enseguida");
  assert.equal(decidirReintento({ ...base, frecuencia: undefined }), null, "corre cuando llega algo");
  assert.equal(decidirReintento({ ...base, aMano: false }), null);
});

test("espera cada vez más entre reintentos y deja de intentar", () => {
  assert.deepEqual([0, 1, 2, 3].map(esperaDelReintento), [600_000, 1_800_000, 7_200_000, null]);
  assert.deepEqual([1, 2, 3, 4, 5, 9].map((n) => esperaDelEvento(n) / 60_000), [5, 10, 20, 40, 60, 60]);
});
