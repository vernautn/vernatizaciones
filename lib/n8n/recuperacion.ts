/*
  Reglas para recuperar lo que n8n no pudo contarle a la web (por ejemplo,
  porque estaba apagada) y para decidir si conviene volver a correr una
  automatización que falló. Son funciones puras, sin red ni base: las usan
  lib/n8n/registro.ts y lib/n8n/mantenimiento.ts, y se prueban con
  lib/n8n/recuperacion.test.ts (npm test).

  Sin imports a propósito: así Node las corre directo en las pruebas.
*/

/** Un nodo de un workflow de n8n (solo lo que se usa acá). */
export interface NodoN8n {
  name: string;
  type: string;
  parameters?: Record<string, unknown>;
  executeOnce?: boolean;
}

interface Item {
  json: Record<string, unknown>;
}

/** Una corrida de un nodo dentro de una ejecución. */
export interface CorridaNodo {
  executionStatus?: string;
  source?: ({ previousNode: string; previousNodeOutput?: number; previousNodeRun?: number } | null)[] | null;
  data?: { main?: (Item[] | null)[] };
  error?: { message?: string; context?: { itemIndex?: number } };
}

/** Una ejecución con sus datos, como la devuelve GET /executions/{id}?includeData=true. */
export interface EjecucionConDatos {
  id: string;
  workflowId: string;
  mode: string;
  status: string;
  startedAt: string;
  stoppedAt?: string | null;
  workflowData?: { nodes?: NodoN8n[] };
  data?: {
    resultData?: {
      runData?: Record<string, CorridaNodo[]>;
      lastNodeExecuted?: string;
      error?: { message?: string };
    };
  };
}

/** Lo que recibe el workflow compartido de errores cuando falla una ejecución. */
export interface AvisoDeError {
  workflowId: string;
  ejecucionId: string;
  /** El nodo que falló. */
  paso: string;
  error: string;
  /** "trigger" si corrió por horario; "webhook" si la dispararon (Probar ahora, un reintento, un formulario). */
  modo: string;
}

const texto = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/**
 * El aviso que tenía una ejecución del workflow de errores (sale de su
 * disparador). Arma lo mismo que ese workflow le manda a /api/n8n/ejecuciones.
 */
export function avisoDeError(ejecucion: EjecucionConDatos): AvisoDeError | null {
  const disparador =
    ejecucion.workflowData?.nodes?.find((n) => n.type === "n8n-nodes-base.errorTrigger")?.name ??
    "Cuando falla una automatización";
  const json = ejecucion.data?.resultData?.runData?.[disparador]?.[0]?.data?.main?.[0]?.[0]?.json as
    | {
        workflow?: { id?: unknown };
        execution?: { id?: unknown; lastNodeExecuted?: unknown; mode?: unknown; error?: { message?: unknown } };
      }
    | undefined;
  const workflowId = texto(json?.workflow?.id);
  const ejecucionId = texto(json?.execution?.id);
  if (!workflowId || !ejecucionId) return null;
  return {
    workflowId,
    ejecucionId,
    paso: texto(json?.execution?.lastNodeExecuted) || "sin nombre",
    error: texto(json?.execution?.error?.message).slice(0, 4000),
    modo: texto(json?.execution?.mode),
  };
}

/**
 * Si el nodo le habla a la web (los endpoints /api/n8n/…): "registro" es el
 * que anota en el Historial; "web", cualquier otro. Sirve tanto para un nodo
 * de una plantilla (con las marcas %%motor.…%%) como para uno ya armado.
 */
export function nodoDeLaWeb(nodo: NodoN8n | undefined): "registro" | "web" | null {
  const url = texto(nodo?.parameters?.url);
  if (url === "%%motor.callbackUrl%%" || /\/api\/n8n\/ejecuciones\/?$/.test(url)) return "registro";
  if (url.startsWith("%%motor.") || /\/api\/n8n\//.test(url)) return "web";
  return null;
}

/** La salida principal de la última corrida de un nodo. */
function salidaDe(runData: Record<string, CorridaNodo[]>, nodo: string) {
  return runData[nodo]?.at(-1)?.data?.main?.[0] ?? undefined;
}

function comoTexto(valor: unknown) {
  if (valor === undefined || valor === null) return "";
  if (typeof valor === "object") return JSON.stringify(valor);
  return String(valor);
}

/*
  Las expresiones que usan los nodos «Registrar en el historial» de las
  plantillas. Si aparece otra, no se adivina: la prueba de las plantillas
  falla y no se recupera nada.
*/
type Contexto = { item: Item; runData: Record<string, CorridaNodo[]>; ejecucionId: string };
const EXPRESIONES: [RegExp, (m: RegExpMatchArray, c: Contexto) => unknown][] = [
  [/^=\{\{\s*\$json\.(\w+)\s*\}\}$/, (m, c) => c.item.json[m[1]]],
  [/^=\{\{\s*\$\('([^']+)'\)\.first\(\)\.json\.(\w+)\s*\}\}$/, (m, c) => salidaDe(c.runData, m[1])?.[0]?.json[m[2]]],
  [/^=\{\{\s*\$execution\.id\s*\}\}$/, (_m, c) => c.ejecucionId],
];

/** El valor de un parámetro, o undefined si es una expresión que no sabemos leer. */
export function evaluarParametro(valor: unknown, contexto: Contexto): string | undefined {
  if (typeof valor !== "string") return comoTexto(valor);
  if (!valor.startsWith("=")) return valor;
  for (const [patron, leer] of EXPRESIONES) {
    const m = valor.match(patron);
    if (m) return comoTexto(leer(m, contexto));
  }
  return undefined;
}

/** Los parámetros del cuerpo de un nodo HTTP (nombre y valor). */
export function parametrosDelCuerpo(nodo: NodoN8n | undefined) {
  const cuerpo = nodo?.parameters?.bodyParameters as { parameters?: { name: string; value: unknown }[] } | undefined;
  return cuerpo?.parameters ?? [];
}

/**
 * Lo que el nodo «Registrar en el historial» de una ejecución quiso mandar y
 * no pudo: un cuerpo por cada item que no llegó (los anteriores al que falló
 * sí llegaron). null si no se puede saber con certeza (faltan los datos de la
 * ejecución o hay una expresión que no sabemos leer).
 */
export function registrosSinAnotar(original: EjecucionConDatos, nombreNodo: string): Record<string, string>[] | null {
  const nodo = original.workflowData?.nodes?.find((n) => n.name === nombreNodo);
  const runData = original.data?.resultData?.runData;
  const parametros = parametrosDelCuerpo(nodo);
  if (!nodo || !runData || parametros.length === 0) return null;

  const cuerpos: Record<string, string>[] = [];
  for (const corrida of runData[nombreNodo] ?? []) {
    if (corrida.executionStatus !== "error" && !corrida.error) continue;
    const origen = corrida.source?.[0];
    if (!origen) return null;
    let items = runData[origen.previousNode]?.[origen.previousNodeRun ?? 0]?.data?.main?.[origen.previousNodeOutput ?? 0];
    if (!items) return null;
    if (nodo.executeOnce) items = items.slice(0, 1);
    for (const item of items.slice(corrida.error?.context?.itemIndex ?? 0)) {
      const cuerpo: Record<string, string> = {};
      for (const p of parametros) {
        const valor = evaluarParametro(p.value, { item, runData, ejecucionId: original.id });
        if (valor === undefined) return null;
        cuerpo[p.name] = valor;
      }
      cuerpos.push(cuerpo);
    }
  }
  return cuerpos.length > 0 ? cuerpos : null;
}

/** Nodos que solo arman o eligen datos: no cambian nada afuera. */
const SIN_EFECTOS = new Set(
  [
    "code", "set", "if", "switch", "merge", "filter", "noOp", "splitInBatches", "splitOut", "aggregate",
    "sort", "limit", "removeDuplicates", "dateTime", "itemLists", "stickyNote", "wait", "respondToWebhook",
    "scheduleTrigger", "webhook", "errorTrigger", "manualTrigger", "executeWorkflowTrigger",
  ].map((t) => `n8n-nodes-base.${t}`),
);

/**
 * Pedidos POST que solo leen: la IA y los endpoints de la web que consultan.
 * También el que guarda los indicadores del día: repetirlo deja lo mismo (una
 * fila por día).
 */
const POST_QUE_LEEN = [
  /generativelanguage\.googleapis\.com/,
  /^%%motor\.(nuevosUrl|contactosUrl|saludUrl|planillasUrl|presupuestosUrl|reclamosUrl|turnosUrl|suscripcionesUrl|pagosProveedoresUrl|indicadoresUrl)%%$/,
  /\/api\/n8n\/(nuevos|contactos|salud|planillas|presupuestos|reclamos|turnos|suscripciones|pagos-proveedores|indicadores)\/?$/,
];

/**
 * Si un nodo cambia algo afuera (manda un mail, escribe en una planilla, sube
 * un archivo, anota en el Historial). Ante la duda, sí.
 */
export function cambiaAlgo(nodo: NodoN8n): boolean {
  const p = nodo.parameters ?? {};
  switch (nodo.type) {
    case "n8n-nodes-base.httpRequest": {
      const metodo = texto(p.method || "GET").toUpperCase();
      if (metodo === "GET" || metodo === "HEAD") return false;
      return !POST_QUE_LEEN.some((patron) => patron.test(texto(p.url)));
    }
    case "n8n-nodes-base.gmail":
      return !["get", "getAll"].includes(texto(p.operation || "send"));
    case "n8n-nodes-base.googleDrive":
      return !["download", "list", "search"].includes(texto(p.operation || "upload"));
    default:
      return !SIN_EFECTOS.has(nodo.type);
  }
}

/** Errores que dicen que el pedido no se llegó a hacer (no hay nada a medias). */
const NO_LLEGO = /ECONNREFUSED|ENOTFOUND|EAI_AGAIN|refused the connection|\b(429|502|503)\b|too many requests|service unavailable|bad gateway/i;

/**
 * Si la ejecución ya había cambiado algo antes de fallar: entonces no se
 * vuelve a correr sola (se repetiría un mail o una fila). Ante la duda, sí.
 */
export function hizoCambios(original: EjecucionConDatos): boolean {
  const runData = original.data?.resultData?.runData;
  const nodos = new Map((original.workflowData?.nodes ?? []).map((n) => [n.name, n]));
  if (!runData || nodos.size === 0) return true;
  return Object.entries(runData).some(([nombre, corridas]) => {
    const nodo = nodos.get(nombre);
    if (!nodo) return true;
    if (!cambiaAlgo(nodo)) return false;
    return corridas.some((c) => {
      const fallo = c.executionStatus === "error" || Boolean(c.error);
      if (!fallo) return (c.data?.main?.[0]?.length ?? 0) > 0;
      // Si falló en el primer item y el pedido ni siquiera llegó, no cambió nada.
      return (c.error?.context?.itemIndex ?? 0) > 0 || !NO_LLEGO.test(c.error?.message ?? "");
    });
  });
}

/** Problemas pasajeros: de red, o el servicio estaba caído o saturado. */
const PASAJEROS = [
  /ECONNRESET|ECONNREFUSED|ETIMEDOUT|ESOCKETTIMEDOUT|EAI_AGAIN|ENOTFOUND|EPIPE|socket hang up/i,
  /timed out|timeout/i,
  /refused the connection|connection to the server was closed|not able to process your request/i,
  /service unavailable|bad gateway|gateway timed out|try again later|too many requests|high demand|overloaded/i,
  /\b(429|500|502|503|504)\b/,
];

/** Si vale la pena volver a intentar: no es un error de la configuración ni de permisos. */
export function esPasajero(error: string) {
  if (!error || /^vz:/.test(error) || /needs to be reconnected/.test(error)) return false;
  return PASAJEROS.some((patron) => patron.test(error));
}

/** Reintentos seguidos como máximo para una misma falla. */
export const MAX_REINTENTOS = 3;

/** Minutos de espera antes de cada reintento. */
const ESPERAS = [10, 30, 120];

/** Cuánto esperar antes del próximo reintento (en ms), o null si ya no quedan. */
export function esperaDelReintento(hechos: number): number | null {
  return hechos < MAX_REINTENTOS ? ESPERAS[hechos] * 60_000 : null;
}

/**
 * Si conviene volver a correr una automatización que falló, y cuánto esperar
 * (ms). Solo las que corren por día, semana o mes (las demás vuelven a correr
 * enseguida), si se pueden disparar a mano, si el error es pasajero y si la
 * que falló corrió por horario o ya era un reintento (una prueba a mano no se
 * repite sola). null: no se reintenta.
 */
export function decidirReintento(d: {
  frecuencia?: string;
  aMano: boolean;
  hechos: number;
  modo?: string;
  pasajero: boolean;
}): number | null {
  const porHorario = d.frecuencia === "dia" || d.frecuencia === "semana" || d.frecuencia === "mes";
  const vale = d.pasajero && d.aMano && porHorario && (d.modo === "trigger" || d.hechos > 0);
  return vale ? esperaDelReintento(d.hechos) : null;
}

/** Espera antes de volver a mandar un evento que no llegó (5, 10, 20, 40 minutos y después cada hora). */
export function esperaDelEvento(intentos: number): number {
  return Math.min(5 * 2 ** Math.max(intentos - 1, 0), 60) * 60_000;
}
