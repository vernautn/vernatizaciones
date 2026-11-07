import "server-only";
import type { EjecucionConDatos } from "./recuperacion";

/*
  Cliente mínimo de la API pública de n8n (v1). Solo lo usa el servidor.
  En n8n 2.x "activar" se llama publicar: el workflow guardado es un borrador
  hasta que se publica, y PUT vuelve a publicar solo si ya estaba publicado.
*/

export const N8N_URL = (process.env.N8N_URL ?? "").replace(/\/+$/, "");
const N8N_API_KEY = process.env.N8N_API_KEY ?? "";

/** Lo que la API acepta al crear o actualizar un workflow. */
export interface WorkflowN8n {
  name: string;
  nodes: unknown[];
  connections: Record<string, unknown>;
  settings: Record<string, unknown>;
}

export class ErrorMotor extends Error {
  constructor(
    mensaje: string,
    readonly estado?: number,
    opciones?: ErrorOptions,
  ) {
    super(mensaje, opciones);
    this.name = "ErrorMotor";
  }
}

/** Una ejecución, como la lista la API (sin los datos de cada nodo). */
export interface EjecucionN8n {
  id: string;
  workflowId: string;
  /** "webhook" si se disparó por su webhook (por ejemplo «Ejecutar ahora»), "trigger" si fue por horario. */
  mode: string;
  status: "canceled" | "crashed" | "error" | "new" | "running" | "success" | "unknown" | "waiting";
  startedAt: string;
  stoppedAt: string | null;
}

/** Credencial de n8n. data son los secretos: la API nunca los devuelve. */
export interface CredencialN8n {
  name: string;
  type: string;
  data: Record<string, unknown>;
}

async function pedir<T>(
  metodo: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  ruta: string,
  cuerpo?: unknown,
  consulta?: Record<string, string>,
): Promise<T> {
  const url = new URL(`${N8N_URL}/api/v1${ruta}`);
  for (const [k, v] of Object.entries(consulta ?? {})) url.searchParams.set(k, v);

  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      method: metodo,
      headers: {
        "X-N8N-API-KEY": N8N_API_KEY,
        accept: "application/json",
        ...(cuerpo === undefined ? {} : { "content-type": "application/json" }),
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    throw new ErrorMotor(`n8n no responde en ${N8N_URL}`, undefined, { cause: e });
  }

  const texto = await respuesta.text();
  if (!respuesta.ok) {
    throw new ErrorMotor(
      `n8n respondió ${respuesta.status} a ${metodo} ${ruta}: ${texto.slice(0, 300)}`,
      respuesta.status,
    );
  }
  return (texto ? JSON.parse(texto) : null) as T;
}

const enRuta = encodeURIComponent;

export const n8n = {
  buscarWorkflows: (nombre: string) =>
    pedir<{ data: { id: string; name: string }[] }>("GET", "/workflows", undefined, {
      name: nombre,
      excludePinnedData: "true",
    }),
  crearWorkflow: (workflow: WorkflowN8n) => pedir<{ id: string }>("POST", "/workflows", workflow),
  /** Si estaba publicado y publicarSiActivo es true, el cambio se publica enseguida. */
  actualizarWorkflow: (id: string, workflow: WorkflowN8n, publicarSiActivo: boolean) =>
    pedir<{ id: string }>("PUT", `/workflows/${enRuta(id)}`, workflow, {
      publishIfActive: String(publicarSiActivo),
    }),
  publicar: (id: string) => pedir<unknown>("POST", `/workflows/${enRuta(id)}/publish`, {}),
  despublicar: (id: string) => pedir<unknown>("POST", `/workflows/${enRuta(id)}/unpublish`),
  borrar: (id: string) => pedir<unknown>("DELETE", `/workflows/${enRuta(id)}`),
  /** Las últimas ejecuciones del workflow, de la más nueva a la más vieja. */
  ejecuciones: (workflowId: string, limite: number) =>
    pedir<{ data: EjecucionN8n[] }>("GET", "/executions", undefined, {
      workflowId,
      limit: String(limite),
    }),
  /**
   * Ejecuciones de todos los workflows (o de uno), de la más nueva a la más
   * vieja, de a una página: nextCursor trae la siguiente.
   */
  listarEjecuciones: (filtro: { workflowId?: string; limite: number; cursor?: string }) =>
    pedir<{ data: EjecucionN8n[]; nextCursor: string | null }>("GET", "/executions", undefined, {
      limit: String(filtro.limite),
      ...(filtro.workflowId ? { workflowId: filtro.workflowId } : {}),
      ...(filtro.cursor ? { cursor: filtro.cursor } : {}),
    }),
  /** Una ejecución con los datos de cada nodo (null si n8n ya no la tiene). */
  ejecucionConDatos: async (id: string) => {
    try {
      return await pedir<EjecucionConDatos>("GET", `/executions/${enRuta(id)}`, undefined, { includeData: "true" });
    } catch (e) {
      if (e instanceof ErrorMotor && e.estado === 404) return null;
      throw e;
    }
  },

  listarCredenciales: () =>
    pedir<{ data: { id: string; name: string; type: string }[] }>("GET", "/credentials", undefined, {
      limit: "250",
    }),
  crearCredencial: (credencial: CredencialN8n) =>
    pedir<{ id: string }>("POST", "/credentials", credencial),
  /** Reemplaza todos los datos de la credencial (no los mezcla con los anteriores). */
  actualizarCredencial: (id: string, credencial: CredencialN8n) =>
    pedir<{ id: string }>("PATCH", `/credentials/${enRuta(id)}`, {
      ...credencial,
      isPartialData: false,
    }),
  borrarCredencial: (id: string) => pedir<unknown>("DELETE", `/credentials/${enRuta(id)}`),
};
