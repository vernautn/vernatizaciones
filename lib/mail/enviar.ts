import "server-only";
import type { Mail } from "./cuenta-vencida";

/*
  Mails que manda la web misma (no n8n), por la API de Resend, desde
  avisos@vernatizaciones.com. Hoy solo el aviso de cuenta desconectada.

  Necesita RESEND_API_KEY (Railway; en desarrollo no hace falta: sin la clave
  no se manda nada y queda en el log). Nunca frena a quien lo llama: si falla,
  devuelve false y queda en el log.
*/

const REMITENTE = process.env.MAIL_REMITENTE || "vernatizaciones <avisos@vernatizaciones.com>";

export async function enviarMail(para: string[], mail: Mail): Promise<boolean> {
  const clave = process.env.RESEND_API_KEY;
  if (!clave) {
    console.warn(`enviarMail: falta RESEND_API_KEY, no se mandó «${mail.asunto}»`);
    return false;
  }
  if (!para.length) return false;
  try {
    const respuesta = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: REMITENTE, to: para, subject: mail.asunto, text: mail.texto, html: mail.html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!respuesta.ok) {
      console.error("enviarMail", respuesta.status, (await respuesta.text()).slice(0, 300));
      return false;
    }
    return true;
  } catch (e) {
    console.error("enviarMail", e);
    return false;
  }
}
