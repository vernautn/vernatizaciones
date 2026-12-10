import { firmaValida, marcarNoEntregado, recibirMensaje } from "@/lib/mensajes/entrantes";
import { motivoNoEntregado } from "@/lib/mensajes/no-entregado";

/*
  Webhook de la app de Meta, para WhatsApp, Instagram y Messenger («URL de
  devolución de llamada» en Meta for Developers → WhatsApp → Configuración,
  → Instagram → Configuración de la API, y → Messenger → Configuración, con el
  campo «messages» de la página). Es público: Meta lo verifica con
  META_VERIFY_TOKEN (GET) y firma cada aviso con el secreto de la app (POST).

  Hay que contestar 200 enseguida: si no, Meta reintenta el mismo aviso.
*/

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const esperado = process.env.META_VERIFY_TOKEN;
  if (params.get("hub.mode") === "subscribe" && esperado && params.get("hub.verify_token") === esperado) {
    return new Response(params.get("hub.challenge") ?? "", { headers: { "content-type": "text/plain" } });
  }
  return new Response("No autorizado", { status: 403 });
}

interface MensajeWhatsApp {
  id: string;
  from: string;
  type: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
}

interface EstadoWhatsApp {
  id?: string;
  status?: string;
  errors?: { code?: number; title?: string; error_data?: { details?: string } }[];
}

interface AvisoMeta {
  object?: string;
  entry?: {
    id?: string;
    // WhatsApp
    changes?: {
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: MensajeWhatsApp[];
        statuses?: EstadoWhatsApp[];
      };
    }[];
    // Instagram y Messenger (páginas de Facebook)
    messaging?: {
      sender?: { id?: string };
      recipient?: { id?: string };
      message?: {
        mid?: string;
        text?: string;
        is_echo?: boolean;
        is_deleted?: boolean;
        is_self?: boolean;
        attachments?: { type?: string }[];
      };
    }[];
  }[];
}

/** El texto de lo que escribió el cliente por WhatsApp (vacío si mandó un audio, una foto…). */
function textoWhatsApp(m: MensajeWhatsApp) {
  return m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "";
}

export async function POST(request: Request) {
  const cuerpo = await request.text();
  if (!firmaValida(request.headers.get("x-hub-signature-256"), cuerpo)) {
    return new Response("Firma inválida", { status: 401 });
  }
  let aviso: AvisoMeta;
  try {
    aviso = JSON.parse(cuerpo);
  } catch {
    return new Response("JSON inválido", { status: 400 });
  }

  const recibir = async (...args: Parameters<typeof recibirMensaje>) => {
    try {
      await recibirMensaje(...args);
    } catch (e) {
      console.error(`webhook de Meta (${args[0]})`, e);
    }
  };

  if (aviso.object === "whatsapp_business_account") {
    for (const entrada of aviso.entry ?? []) {
      for (const cambio of entrada.changes ?? []) {
        const valor = cambio.value;
        const numeroId = valor?.metadata?.phone_number_id;
        if (cambio.field !== "messages" || !numeroId) continue;
        // Los avisos de «entregado» y «leído» (statuses) no traen mensajes. Si
        // una respuesta nuestra no se pudo entregar, se marca en la bandeja con
        // el motivo (y queda en el registro del servidor, sin el texto).
        for (const s of valor?.statuses ?? []) {
          if (s.status !== "failed") continue;
          const motivo = motivoNoEntregado(s.errors);
          console.warn(
            `WhatsApp no entregó un mensaje (número ${numeroId}): ${(s.errors ?? []).map((e) => `#${e.code} ${e.title ?? ""} ${e.error_data?.details ?? ""}`.trim()).join("; ") || "sin motivo"}`,
          );
          if (s.id) {
            try {
              await marcarNoEntregado("whatsapp", numeroId, s.id, motivo);
            } catch (e) {
              console.error("webhook de Meta (no entregado)", e);
            }
          }
        }
        for (const m of valor?.messages ?? []) {
          const nombre = valor?.contacts?.find((c) => c.wa_id === m.from)?.profile?.name ?? "";
          await recibir("whatsapp", numeroId, { id: m.id, de: m.from, texto: textoWhatsApp(m), tipo: m.type, nombre });
        }
      }
    }
  }

  // Instagram y las páginas de Facebook mandan los mensajes con la misma forma.
  const canal = aviso.object === "instagram" ? "instagram" : aviso.object === "page" ? "messenger" : null;
  if (canal) {
    for (const entrada of aviso.entry ?? []) {
      const cuentaId = entrada.id;
      for (const evento of entrada.messaging ?? []) {
        const m = evento.message;
        const de = evento.sender?.id;
        // Solo mensajes que recibe la cuenta: no los que manda ella (is_echo,
        // también nuestras respuestas), los borrados ni las lecturas o reacciones.
        if (!cuentaId || !m?.mid || !de || de === cuentaId || m.is_echo || m.is_deleted || m.is_self) continue;
        const tipo = m.text ? "text" : (m.attachments?.[0]?.type ?? "otro");
        await recibir(canal, cuentaId, { id: m.mid, de, texto: m.text ?? "", tipo, nombre: "" });
      }
    }
  }

  return Response.json({ ok: true });
}
