import "server-only";
import { VERSION_GRAPH } from "@/lib/whatsapp/api";

/*
  «Business Login for Instagram» (API de Instagram con inicio de sesión de
  Instagram): cada empresa conecta su cuenta profesional de Instagram con un
  botón. La web hace el ida y vuelta (/api/instagram/conectar y /callback),
  cambia el permiso corto por uno largo (60 días), suscribe la cuenta a los
  avisos de mensajes y le entrega el token a n8n. El workflow lo renueva cada
  semana (ver /api/n8n/instagram/token).

  En Meta for Developers → la app → Instagram → Configuración de la API con el
  inicio de sesión de Instagram, la «URL de redireccionamiento de OAuth» tiene
  que ser exactamente URL_CALLBACK_INSTAGRAM (https: en desarrollo, un túnel;
  el callback rebota a la web como el de Mercado Pago).
*/

const APP_ID = process.env.INSTAGRAM_APP_ID ?? "";
const APP_SECRET = process.env.INSTAGRAM_APP_SECRET ?? "";
export const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

export const URL_CALLBACK_INSTAGRAM = process.env.INSTAGRAM_REDIRECT_URI || `${URL_APP}/api/instagram/callback`;
export const instagramConfigurado = Boolean(APP_ID && APP_SECRET);

const URL_GRAPH_IG = `https://graph.instagram.com/${VERSION_GRAPH}`;
export const PERMISOS_INSTAGRAM = ["instagram_business_basic", "instagram_business_manage_messages"];

/** Cookie con el «state» del pedido (y la automatización desde la que se vino). */
export const COOKIE_ESTADO_IG = "vz_ig_oauth";
export const RUTA_COOKIE_ESTADO_IG = "/api/instagram";

export function urlAutorizacion(estado: string) {
  const url = new URL("https://www.instagram.com/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: APP_ID,
    redirect_uri: URL_CALLBACK_INSTAGRAM,
    response_type: "code",
    // También el de publicar (lo usa «Publicaciones programadas en Instagram»); no es obligatorio.
    scope: [...PERMISOS_INSTAGRAM, "instagram_business_content_publish"].join(","),
    // Que no ofrezca entrar con Facebook: la cuenta que se conecta es la de Instagram.
    enable_fb_login: "false",
    state: estado,
  }).toString();
  return url.toString();
}

/** A dónde volver: a la configuración de la automatización o a Conexiones con el resultado. */
export function urlVueltaIG(resultado: string, para: string) {
  if (resultado === "conectada" && para) return new URL(`/automatizaciones/${para}/configurar`, URL_APP);
  const url = new URL("/conexiones", URL_APP);
  url.searchParams.set("instagram", resultado);
  if (para) url.searchParams.set("para", para);
  return url;
}

async function json(respuesta: Response) {
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok || datos?.error || datos?.error_type) {
    const mensaje = datos?.error_message ?? datos?.error?.message ?? "";
    throw new Error(`Instagram respondió ${respuesta.status}: ${mensaje}`);
  }
  return datos;
}

export interface CuentaInstagram {
  /** Permiso de 60 días. */
  token: string;
  /** Id de la cuenta profesional: el que llega en los avisos del webhook. */
  cuentaId: string;
  usuario: string;
  permisos: string[];
}

/**
 * Del código de la vuelta a una cuenta lista para usar: permiso corto →
 * permiso largo → datos de la cuenta → suscripción a los avisos de mensajes.
 */
export async function conectarCuenta(codigo: string): Promise<CuentaInstagram> {
  const corto = await json(
    await fetch("https://api.instagram.com/oauth/access_token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: APP_ID,
        client_secret: APP_SECRET,
        grant_type: "authorization_code",
        redirect_uri: URL_CALLBACK_INSTAGRAM,
        code: codigo,
      }),
      signal: AbortSignal.timeout(15_000),
    }),
  );
  // La respuesta viene sola o dentro de «data», según la versión.
  const datosCorto = Array.isArray(corto.data) ? corto.data[0] : corto;
  const permisos = String(datosCorto?.permissions ?? "").split(/[\s,]+/).filter(Boolean);

  const largo = await json(
    await fetch(
      `https://graph.instagram.com/access_token?${new URLSearchParams({
        grant_type: "ig_exchange_token",
        client_secret: APP_SECRET,
        access_token: datosCorto.access_token,
      })}`,
      { signal: AbortSignal.timeout(15_000) },
    ),
  );
  const token: string = largo.access_token;

  const yo = await json(
    await fetch(`${URL_GRAPH_IG}/me?${new URLSearchParams({ fields: "user_id,username", access_token: token })}`, {
      signal: AbortSignal.timeout(10_000),
    }),
  );

  // Sin esto, Meta no avisa de los mensajes nuevos de esta cuenta.
  await json(
    await fetch(
      `${URL_GRAPH_IG}/me/subscribed_apps?${new URLSearchParams({ subscribed_fields: "messages", access_token: token })}`,
      { method: "POST", signal: AbortSignal.timeout(10_000) },
    ),
  );

  return { token, cuentaId: String(yo.user_id), usuario: String(yo.username ?? ""), permisos };
}
