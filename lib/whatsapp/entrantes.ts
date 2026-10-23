import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { ejecutarAhora } from "@/lib/n8n/motor";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  Mensajes que llegan por el webhook de Meta (app/api/meta/webhook). Por cada
  uno: se busca de qué empresa es el número, se guarda en «mensajes» (Meta
  puede mandar dos veces el mismo aviso: el id del mensaje lo frena) y se le
  pasa al workflow de «Respuestas con IA» con lo último de la conversación.
*/

/** Mensajes anteriores que se le pasan a la IA como contexto. */
const HISTORIAL = 12;

/** Meta firma cada aviso con el secreto de la app (header X-Hub-Signature-256). */
export function firmaValida(firma: string | null, cuerpo: string) {
  const secreto = process.env.META_APP_SECRET;
  if (!secreto || !firma?.startsWith("sha256=")) return false;
  const esperada = Buffer.from(`sha256=${createHmac("sha256", secreto).update(cuerpo, "utf8").digest("hex")}`);
  const recibida = Buffer.from(firma);
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}

interface MensajeWhatsApp {
  id: string;
  from: string;
  type: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
}

/** El texto de lo que escribió el cliente (vacío si mandó un audio, una foto…). */
function textoDe(m: MensajeWhatsApp) {
  return (
    m.text?.body ??
    m.button?.text ??
    m.interactive?.button_reply?.title ??
    m.interactive?.list_reply?.title ??
    ""
  ).slice(0, 4000);
}

export async function recibirWhatsApp(numeroId: string, mensaje: MensajeWhatsApp, nombre: string) {
  const admin = supabaseAdmin();
  const { data: conexion } = await admin
    .from("conexiones")
    .select("empresa_id")
    .eq("proveedor", "whatsapp")
    .eq("cuenta_id", numeroId)
    .eq("conectada", true)
    .maybeSingle();
  if (!conexion) {
    console.warn("WhatsApp: llegó un mensaje a un número que no está conectado", numeroId);
    return;
  }

  const { data: automatizacion } = await admin
    .from("automatizaciones_activas")
    .select("id")
    .eq("empresa_id", conexion.empresa_id)
    .eq("tipo", "respuestas-ia-mensajes")
    .eq("estado", "activa")
    .not("n8n_workflow_id", "is", null)
    .maybeSingle();
  if (!automatizacion) return;

  const texto = textoDe(mensaje);
  const contacto = String(mensaje.from).slice(0, 100);
  const { error } = await admin.from("mensajes").insert({
    empresa_id: conexion.empresa_id,
    automatizacion_id: automatizacion.id,
    canal: "whatsapp",
    contacto,
    nombre: nombre.slice(0, 200) || null,
    direccion: "entrante",
    texto: texto || `[${mensaje.type}]`,
    mensaje_id: String(mensaje.id).slice(0, 200),
  });
  if (error) {
    // 23505: Meta repitió el aviso de un mensaje que ya se respondió.
    if (error.code !== "23505") console.error("WhatsApp: guardar el mensaje", error);
    return;
  }

  // Lo último de la conversación (de la última semana), del más viejo al más nuevo.
  const { data: anteriores } = await admin
    .from("mensajes")
    .select("direccion, texto")
    .eq("empresa_id", conexion.empresa_id)
    .eq("canal", "whatsapp")
    .eq("contacto", contacto)
    .gte("fecha", new Date(Date.now() - 7 * 86400_000).toISOString())
    .order("fecha", { ascending: false })
    .limit(HISTORIAL + 1);
  const historial = (anteriores ?? [])
    .slice(1)
    .reverse()
    .map((m) => ({ rol: m.direccion === "entrante" ? "cliente" : "negocio", texto: m.texto }));

  await ejecutarAhora(automatizacion.id, {
    canal: "whatsapp",
    contacto,
    nombre,
    tipo: mensaje.type,
    texto,
    historial,
  });
}
