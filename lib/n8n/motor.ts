import "server-only";
import { createHmac } from "node:crypto";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import type { ConfigAutomatizacion, SlugAutomatizacion } from "@/lib/datos/tipos";
import { ErrorMotor, N8N_URL, n8n, type WorkflowN8n } from "./cliente";
import { credencialIA, credencialWeb } from "./credenciales";
import {
  plantillaDe,
  plantillaErrores,
  plantillaMantenimiento,
  rellenar,
  valoresDeConfig,
  type Valores,
} from "./plantillas";

/*
  Lo que las acciones del servidor usan para manejar los workflows de n8n.
  Cada automatización activa de una empresa es un workflow armado desde su
  plantilla. Las que todavía no tienen plantilla siguen guardándose solo en
  la base, como en la etapa 2.
*/

export { ErrorMotor };

const SECRETO = process.env.N8N_CALLBACK_SECRET ?? "";
/** Clave de la API de Gemini para los pasos con IA (se guarda como credencial de n8n). */
const CLAVE_IA = process.env.GEMINI_API_KEY ?? "";

/** Endpoint de ejecuciones visto desde n8n (en Docker, esta PC es host.docker.internal). */
const URL_CALLBACK =
  process.env.N8N_CALLBACK_URL || "http://host.docker.internal:3000/api/n8n/ejecuciones";
/** Los demás endpoints para n8n están al lado (/api/n8n/...). */
const URL_API_N8N = URL_CALLBACK.replace(/\/ejecuciones\/?$/, "");

export const motorConfigurado = Boolean(N8N_URL && process.env.N8N_API_KEY && SECRETO);

/** Si esta automatización la ejecuta n8n (o solo se guarda en la base). */
export function usaMotor(tipo: string) {
  const auto = obtenerAutomatizacion(tipo);
  return Boolean(motorConfigurado && auto && plantillaDe(auto));
}

/**
 * Si se puede disparar a mano: su plantilla tiene el webhook «Ejecutar ahora».
 * Las que arrancan con un formulario o un mensaje usan esa ruta para recibirlo.
 */
export function seEjecutaAMano(tipo: string) {
  const auto = obtenerAutomatizacion(tipo);
  const plantilla = motorConfigurado && auto && plantillaDe(auto);
  return Boolean(plantilla && plantilla.nodes.some((n) => (n as { name?: string }).name === "Ejecutar ahora"));
}

/**
 * Ruta del webhook «Ejecutar ahora». Lleva una firma con el secreto, así nadie
 * puede adivinarla sin guardar nada extra en la base.
 */
export function rutaEjecutarAhora(automatizacionId: string) {
  const firma = createHmac("sha256", SECRETO).update(automatizacionId).digest("hex").slice(0, 32);
  return `vz/${automatizacionId}/${firma}`;
}

function valoresDelMotor(): Valores {
  return {
    "motor.callbackUrl": URL_CALLBACK,
    "motor.nuevosUrl": `${URL_API_N8N}/nuevos`,
    "motor.mensajesUrl": `${URL_API_N8N}/mensajes`,
    "motor.contactosUrl": `${URL_API_N8N}/contactos`,
    "motor.mantenimientoUrl": `${URL_API_N8N}/mantenimiento`,
    "motor.saludUrl": `${URL_API_N8N}/salud`,
    "motor.planillasUrl": `${URL_API_N8N}/planillas`,
    "motor.copiasUrl": `${URL_API_N8N}/copias`,
    "motor.presupuestosUrl": `${URL_API_N8N}/presupuestos`,
    "motor.pagosProveedoresUrl": `${URL_API_N8N}/pagos-proveedores`,
    "motor.indicadoresUrl": `${URL_API_N8N}/indicadores`,
    "motor.reclamosUrl": `${URL_API_N8N}/reclamos`,
    "motor.turnosUrl": `${URL_API_N8N}/turnos`,
    "motor.suscripcionesUrl": `${URL_API_N8N}/suscripciones`,
    "motor.callbackSecreto": SECRETO,
  };
}

/*
  Dos workflows compartidos por todas las empresas:
  - «avisar errores» avisa al Historial cuando falla cualquier ejecución (n8n
    lo llama solo: es el «Error workflow» de cada automatización). Tiene que
    estar publicado: si no, n8n no lo ejecuta ("is not active and cannot be
    executed").
  - «mantenimiento» le pide a la web cada 5 minutos que recupere lo que quedó
    sin anotar, corra los reintentos y mande lo que quedó esperando
    (lib/n8n/mantenimiento.ts).
  Se crean la primera vez que hace falta y se actualizan una vez por proceso,
  por si cambió la dirección o el secreto.
*/
const compartidos = new Map<string, Promise<string>>();

function workflowCompartido(plantilla: WorkflowN8n) {
  let id = compartidos.get(plantilla.name);
  if (!id) {
    id = (async () => {
      const cuerpo = rellenar(plantilla, valoresDelMotor());
      const { data } = await n8n.buscarWorkflows(cuerpo.name);
      const existente = data.find((w) => w.name === cuerpo.name);
      const id = existente
        ? (await n8n.actualizarWorkflow(existente.id, cuerpo, true)).id
        : (await n8n.crearWorkflow(cuerpo)).id;
      await n8n.publicar(id);
      return id;
    })().catch((e) => {
      compartidos.delete(plantilla.name);
      throw e;
    });
    compartidos.set(plantilla.name, id);
  }
  return id;
}

/** Id del workflow compartido de errores en n8n (lo crea si no existe). */
export const workflowDeErrores = () => workflowCompartido(plantillaErrores);

/** Deja creado y publicado el workflow de mantenimiento. Si falla, se vuelve a intentar la próxima vez. */
export async function asegurarMantenimiento() {
  try {
    await workflowCompartido(plantillaMantenimiento);
  } catch (e) {
    console.error("workflow de mantenimiento", e);
  }
}

export interface DatosWorkflow {
  /** Id de la fila en automatizaciones_activas. */
  id: string;
  tipo: SlugAutomatizacion;
  config: ConfigAutomatizacion;
  estado: "activa" | "pausada";
  /** Id del workflow en n8n, si ya existe. */
  workflowId: string | null;
  /** Cuándo se activó (las facturas se buscan desde ahí). */
  creadaEl: string;
  empresa: string;
  /** Ids de las credenciales de Google de la empresa en n8n (null si no conectó). */
  google: { sheets: string | null; gmail: string | null; drive: string | null; calendar: string | null };
  /** Credencial de Mercado Pago de la empresa en n8n e id de su cuenta (null si no conectó). */
  mercadoPago: { credencial: string | null; cuenta: string | null };
  /** Credencial de Mercado Libre de la empresa en n8n e id de su cuenta de vendedor (null si no conectó). */
  mercadoLibre: { credencial: string | null; cuenta: string | null };
  /** Credencial de WhatsApp de la empresa en n8n e identificador de su número. */
  whatsapp: { credencial: string | null; numeroId: string | null };
  /** Credencial de Instagram de la empresa en n8n e id de su cuenta profesional. */
  instagram: { credencial: string | null; cuenta: string | null };
  /** Credencial de la página de Facebook (Messenger) de la empresa en n8n. */
  messenger: { credencial: string | null };
}

async function armarWorkflow(datos: DatosWorkflow): Promise<WorkflowN8n> {
  const auto = obtenerAutomatizacion(datos.tipo);
  const plantilla = auto && plantillaDe(auto);
  if (!auto || !plantilla) throw new Error(`No hay plantilla de n8n para «${datos.tipo}»`);

  // Las credenciales se agregan solo si existen: una plantilla que las usa
  // sin la cuenta conectada falla con «Faltan datos» en vez de quedar rota.
  const credenciales: Valores = {};
  if (datos.google.sheets) credenciales["google.credencialSheets"] = datos.google.sheets;
  if (datos.google.gmail) credenciales["google.credencialGmail"] = datos.google.gmail;
  if (datos.google.drive) credenciales["google.credencialDrive"] = datos.google.drive;
  if (datos.google.calendar) credenciales["google.credencialCalendar"] = datos.google.calendar;
  if (datos.mercadoPago.credencial) credenciales["mercadopago.credencial"] = datos.mercadoPago.credencial;
  if (datos.mercadoLibre.credencial) credenciales["mercadolibre.credencial"] = datos.mercadoLibre.credencial;
  if (datos.whatsapp.credencial) credenciales["whatsapp.credencial"] = datos.whatsapp.credencial;
  if (datos.whatsapp.numeroId) credenciales["whatsapp.numeroId"] = datos.whatsapp.numeroId;
  if (datos.instagram.credencial) credenciales["instagram.credencial"] = datos.instagram.credencial;
  if (datos.messenger.credencial) credenciales["messenger.credencial"] = datos.messenger.credencial;
  if (CLAVE_IA && JSON.stringify(plantilla).includes("%%motor.credencialIA%%")) {
    credenciales["motor.credencialIA"] = await credencialIA(CLAVE_IA);
  }
  if (JSON.stringify(plantilla).includes("%%motor.credencialWeb%%")) {
    credenciales["motor.credencialWeb"] = await credencialWeb(SECRETO);
  }

  const workflow = rellenar(plantilla, {
    ...valoresDelMotor(),
    ...valoresDeConfig(auto, datos.config),
    ...credenciales,
    "automatizacion.id": datos.id,
    "automatizacion.desde": Math.floor(Date.parse(datos.creadaEl) / 1000),
    "empresa.nombre": datos.empresa,
    "mercadopago.cuenta": datos.mercadoPago.cuenta ?? "",
    "mercadolibre.cuenta": datos.mercadoLibre.cuenta ?? "",
    "instagram.cuenta": datos.instagram.cuenta ?? "",
    "motor.webhookRuta": rutaEjecutarAhora(datos.id),
  });
  await asegurarMantenimiento();
  return {
    ...workflow,
    name: `${auto.titulo} · ${datos.empresa} · ${datos.id.slice(0, 8)}`,
    settings: { ...workflow.settings, errorWorkflow: await workflowDeErrores() },
  };
}

/**
 * Deja el workflow en n8n igual a la configuración y al estado de la base:
 * lo crea si no existe (o si lo borraron en n8n), lo actualiza y lo publica o
 * despublica. Devuelve su id.
 */
export async function sincronizarWorkflow(datos: DatosWorkflow): Promise<string> {
  const workflow = await armarWorkflow(datos);
  const activa = datos.estado === "activa";

  let workflowId = datos.workflowId;
  if (workflowId) {
    try {
      await n8n.actualizarWorkflow(workflowId, workflow, activa);
    } catch (e) {
      if (!(e instanceof ErrorMotor && e.estado === 404)) throw e;
      workflowId = null;
    }
  }
  workflowId ??= (await n8n.crearWorkflow(workflow)).id;

  if (activa) await n8n.publicar(workflowId);
  else await despublicar(workflowId);
  return workflowId;
}

/** Apaga el workflow. Si ya no existe en n8n, no hay nada que apagar. */
export async function despublicar(workflowId: string) {
  try {
    await n8n.despublicar(workflowId);
  } catch (e) {
    if (!(e instanceof ErrorMotor && e.estado === 404)) throw e;
  }
}

const esperar = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

/**
 * Para deshacer una activación que no se pudo guardar en la base. n8n no deja
 * borrar un workflow publicado, y despublicar termina un momento después
 * (mientras tanto, borrar responde 409).
 */
export async function borrarWorkflow(workflowId: string) {
  try {
    await despublicar(workflowId);
    for (let intento = 1; ; intento++) {
      try {
        await n8n.borrar(workflowId);
        return;
      } catch (e) {
        if (!(e instanceof ErrorMotor && e.estado === 409) || intento === 10) throw e;
        await esperar(500);
      }
    }
  } catch (e) {
    console.error("borrarWorkflow", e);
  }
}

/**
 * Dispara una ejecución ya mismo, sin esperar al horario (o con datos, como
 * un contacto del formulario web). Justo después de publicar, el webhook
 * tarda un momento en quedar registrado (responde 404).
 */
export async function ejecutarAhora(automatizacionId: string, datos?: Record<string, unknown>) {
  await llamarWebhook(automatizacionId, datos, 15_000);
}

/**
 * Para los workflows que contestan (la página de reservas): llama al webhook
 * con los datos, espera a que n8n responda y devuelve lo que respondió.
 */
export async function consultarMotor(automatizacionId: string, datos: Record<string, unknown>, esperaMs = 30_000) {
  const respuesta = await llamarWebhook(automatizacionId, datos, esperaMs);
  try {
    return (await respuesta.json()) as unknown;
  } catch (e) {
    throw new ErrorMotor("n8n no respondió JSON", respuesta.status, { cause: e });
  }
}

async function llamarWebhook(automatizacionId: string, datos: Record<string, unknown> | undefined, esperaMs: number) {
  const url = `${N8N_URL}/webhook/${rutaEjecutarAhora(automatizacionId)}`;
  for (let intento = 1; ; intento++) {
    let respuesta: Response;
    try {
      respuesta = await fetch(url, {
        method: "POST",
        // El secreto va siempre: los webhooks delicados lo exigen (ver credencialWeb).
        headers: { "x-vz-secreto": SECRETO, ...(datos ? { "content-type": "application/json" } : {}) },
        ...(datos ? { body: JSON.stringify(datos) } : {}),
        signal: AbortSignal.timeout(esperaMs),
      });
    } catch (e) {
      throw new ErrorMotor(`n8n no responde en ${N8N_URL}`, undefined, { cause: e });
    }
    if (respuesta.ok) return respuesta;
    if (respuesta.status !== 404 || intento === 10) {
      throw new ErrorMotor(`n8n respondió ${respuesta.status} al webhook`, respuesta.status);
    }
    await esperar(500);
  }
}

/**
 * La ejecución disparada a mano que empezó después de `desde` (ms), o
 * undefined si n8n todavía no la muestra. Las de horario no cuentan.
 */
export async function ejecucionAMano(workflowId: string, desde: number) {
  const { data } = await n8n.ejecuciones(workflowId, 10);
  // Unos segundos de margen por si el reloj de n8n no coincide con el de la web.
  const deEsta = data.filter((e) => e.mode === "webhook" && Date.parse(e.startedAt) >= desde - 5000);
  return deEsta.at(-1);
}
