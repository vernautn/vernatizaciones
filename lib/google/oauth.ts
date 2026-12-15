import "server-only";

/*
  OAuth de Google para que cada empresa conecte su propia cuenta. La web hace
  el ida y vuelta con Google (/api/google/conectar y /api/google/callback) y le
  entrega los tokens a n8n como credenciales de esa empresa. Acá no se guardan.

  En Google Cloud, el cliente tiene que ser «Aplicación web» y tener como URI
  de redireccionamiento exactamente URL_CALLBACK_GOOGLE.
*/

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

export const URL_CALLBACK_GOOGLE = `${URL_APP}/api/google/callback`;

export const googleConfigurado = Boolean(CLIENT_ID && CLIENT_SECRET);

/**
 * Cookie con el «state» del pedido a Google (y la automatización desde la que
 * se vino), para comprobar en el callback que la vuelta es de este navegador.
 */
export const COOKIE_ESTADO = "vz_google_oauth";
export const RUTA_COOKIE_ESTADO = "/api/google";

/**
 * A dónde volver: si se vino desde una automatización y salió bien, a su
 * configuración; si no, a Conexiones con el resultado para mostrar el mensaje.
 */
export function urlVuelta(origen: string, resultado: string, para: string) {
  if (resultado === "conectada" && para) {
    return new URL(`/automatizaciones/${para}/configurar`, origen);
  }
  const url = new URL("/conexiones", origen);
  url.searchParams.set("google", resultado);
  if (para) url.searchParams.set("para", para);
  return url;
}

/**
 * Pide los permisos indicados (ver lib/google/permisos.ts). Con
 * include_granted_scopes, Google muestra solo los que faltan y el token nuevo
 * incluye también los que la empresa ya había dado.
 */
export function urlAutorizacion(estado: string, permisos: readonly string[]) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: URL_CALLBACK_GOOGLE,
    response_type: "code",
    scope: ["openid", "email", ...permisos].join(" "),
    // offline + consent: Google siempre devuelve un refresh_token, aunque
    // la empresa ya hubiera conectado antes. select_account: si la persona
    // tiene varias cuentas de Google abiertas, elige con cuál conectar.
    access_type: "offline",
    prompt: "select_account consent",
    include_granted_scopes: "true",
    state: estado,
  }).toString();
  return url.toString();
}

/** La respuesta de Google tal como la guarda n8n en la credencial. */
export interface TokensGoogle {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  scope: string;
  token_type: string;
}

export async function canjearCodigo(codigo: string): Promise<{ tokens: TokensGoogle; email: string | null }> {
  const respuesta = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: codigo,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: URL_CALLBACK_GOOGLE,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const datos = await respuesta.json();
  if (!respuesta.ok) {
    throw new Error(`Google respondió ${respuesta.status}: ${datos.error ?? ""} ${datos.error_description ?? ""}`);
  }
  if (!datos.refresh_token) throw new Error("Google no devolvió refresh_token");
  return {
    tokens: {
      access_token: datos.access_token,
      refresh_token: datos.refresh_token,
      expires_in: datos.expires_in,
      scope: datos.scope,
      token_type: datos.token_type,
    },
    email: emailDelIdToken(datos.id_token),
  };
}

/**
 * El id_token llega directo de Google por HTTPS en la misma respuesta, así que
 * alcanza con leerlo: no hace falta verificar la firma.
 */
function emailDelIdToken(idToken: unknown) {
  if (typeof idToken !== "string") return null;
  try {
    const datos = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return typeof datos.email === "string" ? datos.email : null;
  } catch {
    return null;
  }
}

/**
 * Datos de una credencial de n8n (Sheets, Gmail o Drive). Las tres llevan el
 * mismo token, con todos los permisos que dio la empresa.
 */
export function datosCredencialN8n(tokens: TokensGoogle) {
  return {
    clientId: CLIENT_ID,
    clientSecret: CLIENT_SECRET,
    oauthTokenData: tokens,
    customScopes: true,
    enabledScopes: tokens.scope,
  };
}

/**
 * Le avisa a Google que dejamos de usar un token. Ojo: anula todo el permiso
 * que la empresa le dio a la app, también el de conexiones anteriores. Usarlo
 * solo si la empresa no tenía otra conexión funcionando.
 */
export async function revocarToken(token: string) {
  try {
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    console.error("revocarToken", e);
  }
}
