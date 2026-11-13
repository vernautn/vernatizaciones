import "server-only";

/*
  OAuth de Mercado Libre para que cada empresa conecte su cuenta de vendedor
  con un botón. La web hace el ida y vuelta (/api/mercadolibre/conectar y
  /callback) y le entrega los tokens a n8n como una credencial OAuth2 de la
  empresa. El access_token dura 6 horas: n8n lo renueva solo cuando Mercado
  Libre responde 401, con el refresh_token (que cambia en cada renovación:
  n8n guarda el nuevo). Acá no se guardan.

  En Mercado Libre Developers (developers.mercadolibre.com.ar → Mis
  aplicaciones), la aplicación tiene que tener como «URI de redirect»
  exactamente URL_CALLBACK_ML (https: en desarrollo, la de un túnel; el
  callback devuelve al navegador a la dirección de la web), los permisos de
  lectura y escritura, y «offline_access» para recibir el refresh_token.
*/

const CLIENT_ID = process.env.MERCADOLIBRE_CLIENT_ID ?? "";
const CLIENT_SECRET = process.env.MERCADOLIBRE_CLIENT_SECRET ?? "";
export const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

export const URL_CALLBACK_ML = process.env.MERCADOLIBRE_REDIRECT_URI || `${URL_APP}/api/mercadolibre/callback`;

export const mercadoLibreConfigurado = Boolean(CLIENT_ID && CLIENT_SECRET);

const URL_AUTORIZACION = "https://auth.mercadolibre.com.ar/authorization";
const URL_TOKEN = "https://api.mercadolibre.com/oauth/token";

/** Cookie con el «state» del pedido (y la automatización desde la que se vino). */
export const COOKIE_ESTADO_ML = "vz_ml_oauth";
export const RUTA_COOKIE_ESTADO_ML = "/api/mercadolibre";

export function urlAutorizacion(estado: string) {
  const url = new URL(URL_AUTORIZACION);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    redirect_uri: URL_CALLBACK_ML,
    state: estado,
  }).toString();
  return url.toString();
}

/** La respuesta de Mercado Libre tal como la guarda n8n en la credencial. */
export interface TokensMercadoLibre {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  user_id: number;
}

export async function canjearCodigo(codigo: string): Promise<TokensMercadoLibre> {
  const respuesta = await fetch(URL_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      code: codigo,
      redirect_uri: URL_CALLBACK_ML,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    throw new Error(`Mercado Libre respondió ${respuesta.status}: ${datos.error ?? ""} ${datos.message ?? ""}`);
  }
  if (!datos.access_token) throw new Error("Mercado Libre no devolvió el token");
  // Sin refresh_token (la aplicación no tiene offline_access), a las 6 horas se cortaría.
  if (!datos.refresh_token) throw new Error("Mercado Libre no devolvió el refresh_token: falta «offline_access» en la aplicación");
  return {
    access_token: datos.access_token,
    refresh_token: datos.refresh_token,
    token_type: datos.token_type ?? "bearer",
    expires_in: datos.expires_in,
    scope: datos.scope ?? "",
    user_id: datos.user_id,
  };
}

/** El apodo de la cuenta (y su país), para mostrar en Conexiones. */
export async function cuentaDe(accessToken: string): Promise<{ apodo: string | null; sitio: string | null }> {
  try {
    const respuesta = await fetch("https://api.mercadolibre.com/users/me", {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!respuesta.ok) return { apodo: null, sitio: null };
    const datos = await respuesta.json();
    return { apodo: datos.nickname || datos.email || null, sitio: datos.site_id || null };
  } catch {
    return { apodo: null, sitio: null };
  }
}

/**
 * Datos de la credencial OAuth2 genérica de n8n («oAuth2Api»). Con el
 * refresh_token y el accessTokenUrl, n8n renueva el token cuando Mercado Libre
 * responde 401.
 */
export function datosCredencialN8n(tokens: TokensMercadoLibre) {
  return {
    grantType: "authorizationCode",
    authUrl: URL_AUTORIZACION,
    accessTokenUrl: URL_TOKEN,
    clientId: CLIENT_ID,
    clientSecret: CLIENT_SECRET,
    scope: tokens.scope,
    authQueryParameters: "",
    authentication: "body",
    oauthTokenData: tokens,
    allowedHttpRequestDomains: "domains",
    allowedDomains: "api.mercadolibre.com",
  };
}

/** A dónde volver: a la configuración de la automatización o a Conexiones con el resultado. */
export function urlVueltaML(resultado: string, para: string) {
  if (resultado === "conectada" && para) return new URL(`/automatizaciones/${para}/configurar`, URL_APP);
  const url = new URL("/conexiones", URL_APP);
  url.searchParams.set("mercadolibre", resultado);
  if (para) url.searchParams.set("para", para);
  return url;
}
