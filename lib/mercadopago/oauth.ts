import "server-only";

/*
  OAuth de Mercado Pago para que cada empresa conecte su cuenta con un botón
  (sin copiar claves). La web hace el ida y vuelta (/api/mercadopago/conectar
  y /callback) y le entrega los tokens a n8n como una credencial OAuth2 de la
  empresa, que n8n renueva sola. Acá no se guardan.

  En Mercado Pago Developers, la aplicación tiene que tener como «URL de
  redireccionamiento» exactamente URL_CALLBACK_MP. Mercado Pago la exige en
  https: en desarrollo puede ser la de un túnel (ver README), y el callback
  devuelve al navegador a la dirección de la web.
*/

const CLIENT_ID = process.env.MERCADOPAGO_CLIENT_ID ?? "";
const CLIENT_SECRET = process.env.MERCADOPAGO_CLIENT_SECRET ?? "";
export const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

export const URL_CALLBACK_MP = process.env.MERCADOPAGO_REDIRECT_URI || `${URL_APP}/api/mercadopago/callback`;

export const mercadoPagoConfigurado = Boolean(CLIENT_ID && CLIENT_SECRET);

const URL_AUTORIZACION = "https://auth.mercadopago.com/authorization";
const URL_TOKEN = "https://api.mercadopago.com/oauth/token";

/** Cookie con el «state» del pedido (y la automatización desde la que se vino). */
export const COOKIE_ESTADO_MP = "vz_mp_oauth";
export const RUTA_COOKIE_ESTADO_MP = "/api/mercadopago";

export function urlAutorizacion(estado: string) {
  const url = new URL(URL_AUTORIZACION);
  url.search = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    platform_id: "mp",
    state: estado,
    redirect_uri: URL_CALLBACK_MP,
  }).toString();
  return url.toString();
}

/** La respuesta de Mercado Pago tal como la guarda n8n en la credencial. */
export interface TokensMercadoPago {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  user_id: number;
}

export async function canjearCodigo(codigo: string): Promise<TokensMercadoPago> {
  const respuesta = await fetch(URL_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      code: codigo,
      grant_type: "authorization_code",
      redirect_uri: URL_CALLBACK_MP,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const datos = await respuesta.json();
  if (!respuesta.ok) {
    throw new Error(`Mercado Pago respondió ${respuesta.status}: ${datos.error ?? ""} ${datos.message ?? ""}`);
  }
  if (!datos.access_token || !datos.refresh_token) throw new Error("Mercado Pago no devolvió los tokens");
  return {
    access_token: datos.access_token,
    refresh_token: datos.refresh_token,
    token_type: datos.token_type ?? "bearer",
    expires_in: datos.expires_in,
    scope: datos.scope ?? "",
    user_id: datos.user_id,
  };
}

/** Mail (o nombre de usuario) de la cuenta, para mostrar en Conexiones. */
export async function cuentaDe(accessToken: string): Promise<string | null> {
  try {
    const respuesta = await fetch("https://api.mercadopago.com/users/me", {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!respuesta.ok) return null;
    const datos = await respuesta.json();
    return datos.email || datos.nickname || null;
  } catch {
    return null;
  }
}

/**
 * Datos de la credencial OAuth2 genérica de n8n («oAuth2Api»). Con el
 * refresh_token y el accessTokenUrl, n8n renueva el token solo cuando
 * Mercado Pago responde 401 (el access_token dura 180 días).
 */
export function datosCredencialN8n(tokens: TokensMercadoPago) {
  return {
    grantType: "authorizationCode",
    authUrl: URL_AUTORIZACION,
    accessTokenUrl: URL_TOKEN,
    clientId: CLIENT_ID,
    clientSecret: CLIENT_SECRET,
    scope: tokens.scope,
    authQueryParameters: "platform_id=mp",
    authentication: "body",
    oauthTokenData: tokens,
    allowedHttpRequestDomains: "domains",
    allowedDomains: "api.mercadopago.com",
  };
}

/** A dónde volver: a la configuración de la automatización o a Conexiones con el resultado. */
export function urlVueltaMP(resultado: string, para: string) {
  if (resultado === "conectada" && para) return new URL(`/automatizaciones/${para}/configurar`, URL_APP);
  const url = new URL("/conexiones", URL_APP);
  url.searchParams.set("mercadopago", resultado);
  if (para) url.searchParams.set("para", para);
  return url;
}
