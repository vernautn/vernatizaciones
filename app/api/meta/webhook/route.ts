import { firmaValida, recibirWhatsApp } from "@/lib/whatsapp/entrantes";

/*
  Webhook de la app de Meta («URL de devolución de llamada» en Meta for
  Developers → WhatsApp → Configuración). Es público: Meta lo verifica con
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

interface AvisoMeta {
  object?: string;
  entry?: {
    changes?: {
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: Parameters<typeof recibirWhatsApp>[1][];
      };
    }[];
  }[];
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

  if (aviso.object === "whatsapp_business_account") {
    for (const entrada of aviso.entry ?? []) {
      for (const cambio of entrada.changes ?? []) {
        const valor = cambio.value;
        const numeroId = valor?.metadata?.phone_number_id;
        if (cambio.field !== "messages" || !numeroId) continue;
        // Los avisos de «entregado» y «leído» (statuses) no traen mensajes.
        for (const mensaje of valor?.messages ?? []) {
          const nombre = valor?.contacts?.find((c) => c.wa_id === mensaje.from)?.profile?.name ?? "";
          try {
            await recibirWhatsApp(numeroId, mensaje, nombre);
          } catch (e) {
            console.error("webhook de Meta (WhatsApp)", e);
          }
        }
      }
    }
  }
  return Response.json({ ok: true });
}
