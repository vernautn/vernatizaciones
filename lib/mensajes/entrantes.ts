import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { guardarEventoPendiente } from "@/lib/n8n/mantenimiento";
import { ejecutarAhora } from "@/lib/n8n/motor";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  Mensajes que llegan por el webhook de Meta (app/api/meta/webhook), de
  WhatsApp, de Instagram o de Messenger. Por cada uno: se busca de qué empresa es la cuenta
  que lo recibió, se guarda en «mensajes» (Meta puede mandar dos veces el
  mismo aviso: el id del mensaje lo frena) y se le pasa al workflow de
  Respuestas con IA de ese canal con lo último de la conversación. Si n8n no
  responde, queda en eventos_pendientes y el mantenimiento se lo vuelve a
  mandar (hasta un día después).
*/

export type Canal = "whatsapp" | "instagram" | "messenger";

/** Qué automatización responde los mensajes de cada canal. */
const AUTOMATIZACION: Record<Canal, string> = {
  whatsapp: "respuestas-ia-mensajes",
  instagram: "respuestas-ia-instagram",
  messenger: "respuestas-ia-messenger",
};

/** Mensajes anteriores que se le pasan a la IA como contexto. */
const HISTORIAL = 12;

/** Sin mensajes con el contacto durante este tiempo, el próximo empieza una conversación nueva. */
const CONVERSACION_NUEVA = 12 * 3600_000;

/**
 * Meta firma cada aviso con el secreto de la app (header X-Hub-Signature-256).
 * Los de Instagram pueden venir firmados con el secreto de la app de Instagram.
 */
export function firmaValida(firma: string | null, cuerpo: string) {
  if (!firma?.startsWith("sha256=")) return false;
  const recibida = Buffer.from(firma);
  return [process.env.META_APP_SECRET, process.env.INSTAGRAM_APP_SECRET].some((secreto) => {
    if (!secreto) return false;
    const esperada = Buffer.from(`sha256=${createHmac("sha256", secreto).update(cuerpo, "utf8").digest("hex")}`);
    return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
  });
}

export interface MensajeEntrante {
  /** Id del mensaje en WhatsApp, Instagram o Messenger. */
  id: string;
  /** Quién lo mandó: el número (WhatsApp) o el id del usuario en Instagram o en la página de Facebook. */
  de: string;
  /** Vacío si no es texto (un audio, una foto…). */
  texto: string;
  tipo: string;
  nombre: string;
}

/** cuentaId: el número de WhatsApp, la cuenta de Instagram o la página de Facebook de la empresa que recibió el mensaje. */
export async function recibirMensaje(canal: Canal, cuentaId: string, mensaje: MensajeEntrante) {
  const admin = supabaseAdmin();
  const { data: conexion } = await admin
    .from("conexiones")
    .select("empresa_id")
    .eq("proveedor", canal)
    .eq("cuenta_id", cuentaId)
    .eq("conectada", true)
    .maybeSingle();
  if (!conexion) {
    console.warn(`${canal}: llegó un mensaje a una cuenta que no está conectada`, cuentaId);
    return;
  }

  const { data: automatizacion } = await admin
    .from("automatizaciones_activas")
    .select("id")
    .eq("empresa_id", conexion.empresa_id)
    .eq("tipo", AUTOMATIZACION[canal])
    .eq("estado", "activa")
    .not("n8n_workflow_id", "is", null)
    .maybeSingle();
  if (!automatizacion) return;

  const texto = mensaje.texto.slice(0, 4000);
  const contacto = mensaje.de.slice(0, 100);
  const { data: guardado, error } = await admin
    .from("mensajes")
    .insert({
      empresa_id: conexion.empresa_id,
      automatizacion_id: automatizacion.id,
      canal,
      contacto,
      nombre: mensaje.nombre.slice(0, 200) || null,
      direccion: "entrante",
      texto: texto || `[${mensaje.tipo}]`,
      mensaje_id: mensaje.id.slice(0, 200),
    })
    .select("id")
    .single();
  if (error || !guardado) {
    // 23505: Meta repitió el aviso de un mensaje que ya se respondió.
    if (error?.code !== "23505") console.error(`${canal}: guardar el mensaje`, error);
    return;
  }

  // Lo último de la conversación (de la última semana), del más viejo al más nuevo.
  const { data: anteriores } = await admin
    .from("mensajes")
    .select("direccion, texto, fecha")
    .eq("empresa_id", conexion.empresa_id)
    .eq("canal", canal)
    .eq("contacto", contacto)
    .gte("fecha", new Date(Date.now() - 7 * 86400_000).toISOString())
    .order("fecha", { ascending: false })
    .limit(HISTORIAL + 1);
  const historial = (anteriores ?? [])
    .slice(1)
    .reverse()
    .map((m) => ({ rol: m.direccion === "entrante" ? "cliente" : "negocio", texto: m.texto }));
  // Una conversación es nueva si con este contacto no hubo mensajes en las últimas horas
  // (la empresa puede pedir que le avisemos de cada una).
  const anterior = anteriores?.[1];
  const nueva = !anterior || Date.now() - Date.parse(anterior.fecha) > CONVERSACION_NUEVA;

  // entrante_id: n8n lo devuelve con la clasificación de la IA (para la bandeja de mensajes).
  const datos = { canal, contacto, nombre: mensaje.nombre, tipo: mensaje.tipo, texto, historial, nueva, entrante_id: guardado.id };
  try {
    await ejecutarAhora(automatizacion.id, datos);
  } catch (e) {
    console.error(`${canal}: queda esperando`, e);
    const guardado = await guardarEventoPendiente({
      empresaId: conexion.empresa_id,
      automatizacionId: automatizacion.id,
      origen: canal,
      datos,
      error: e,
    });
    if (!guardado) throw e;
  }
}

/**
  Meta avisó que una respuesta nuestra no llegó (WhatsApp, estado «failed»).
  Se marca el mensaje guardado con ese id, solo si es de la empresa dueña de
  la cuenta. La bandeja la muestra como no entregada y la conversación vuelve
  a esperar a una persona.
*/
export async function marcarNoEntregado(canal: Canal, cuentaId: string, mensajeId: string, motivo: string) {
  const admin = supabaseAdmin();
  const { data: conexion } = await admin
    .from("conexiones")
    .select("empresa_id")
    .eq("proveedor", canal)
    .eq("cuenta_id", cuentaId)
    .maybeSingle();
  if (!conexion) return false;
  const { data, error } = await admin
    .from("mensajes")
    .update({ no_entregado: motivo, no_entregado_el: new Date().toISOString() })
    .eq("empresa_id", conexion.empresa_id)
    .eq("canal", canal)
    .eq("mensaje_id", mensajeId.slice(0, 200))
    .eq("direccion", "saliente")
    .is("no_entregado", null)
    .select("id");
  if (error) console.error(`${canal}: marcar no entregado`, error);
  return (data?.length ?? 0) > 0;
}
