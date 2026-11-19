import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { URL_GRAPH, VERSION_GRAPH } from "@/lib/whatsapp/api";

/*
  Conexión con una página de Facebook, para responder sus mensajes de
  Messenger. Es la misma app de Meta que WhatsApp (META_APP_ID y
  META_APP_SECRET), con el producto Messenger y el inicio de sesión de
  Facebook. La web hace el ida y vuelta (/api/messenger/conectar y /callback):
  código → permiso del usuario → permiso largo → sus páginas → token de la
  página elegida (sale de un permiso largo: no vence) → suscripción de la
  página a los avisos de mensajes → credencial de n8n.

  Si la persona administra varias páginas, elige una en Conexiones: mientras
  tanto, el permiso del usuario queda cifrado en una cookie de 10 minutos
  (COOKIE_PAGINAS) que solo lee el servidor.

  En Meta for Developers → la app → Inicio de sesión con Facebook (para
  empresas) → Configuración, la «URL de redireccionamiento de OAuth válida»
  tiene que ser exactamente URL_CALLBACK_MESSENGER (https: en desarrollo, un
  túnel; el callback rebota a la web como el de Instagram).
*/

export const APP_ID = process.env.META_APP_ID ?? "";
const APP_SECRET = process.env.META_APP_SECRET ?? "";
/** Si la app usa «Inicio de sesión con Facebook para empresas», el id de la configuración (los permisos salen de ahí). */
const CONFIG_ID = process.env.MESSENGER_CONFIG_ID ?? "";
export const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

export const URL_CALLBACK_MESSENGER = process.env.MESSENGER_REDIRECT_URI || `${URL_APP}/api/messenger/callback`;
export const messengerConfigurado = Boolean(APP_ID && APP_SECRET);

/** Lo mínimo para listar las páginas, suscribirlas a los avisos y responder mensajes. */
export const PERMISOS_MESSENGER = ["pages_show_list", "pages_manage_metadata", "pages_messaging"];
/** Los que se piden (Meta exige business_management junto con los de páginas en las apps de empresa). */
// pages_manage_posts: para «Publicaciones programadas en Facebook» (no es obligatorio para los mensajes).
const PERMISOS_PEDIDOS = [...PERMISOS_MESSENGER, "pages_read_engagement", "pages_manage_posts", "business_management"];

/** Cookie con el «state» del pedido (y la automatización desde la que se vino). */
export const COOKIE_ESTADO_FB = "vz_fb_oauth";
/** Cookie con las páginas para elegir (cifrada). */
export const COOKIE_PAGINAS = "vz_fb_paginas";
export const RUTA_COOKIE_FB = "/api/messenger";

/** La pantalla de permisos de Facebook (la usan también la conexión de Instagram). */
export function urlDialogoFacebook(opciones: { estado: string; vuelta: string; configId: string; permisos: string[] }) {
  const url = new URL(`https://www.facebook.com/${VERSION_GRAPH}/dialog/oauth`);
  const params: Record<string, string> = {
    client_id: APP_ID,
    redirect_uri: opciones.vuelta,
    response_type: "code",
    state: opciones.estado,
  };
  if (opciones.configId) params.config_id = opciones.configId;
  else params.scope = opciones.permisos.join(",");
  url.search = new URLSearchParams(params).toString();
  return url.toString();
}

export function urlAutorizacion(estado: string) {
  return urlDialogoFacebook({ estado, vuelta: URL_CALLBACK_MESSENGER, configId: CONFIG_ID, permisos: PERMISOS_PEDIDOS });
}

/** A dónde volver: a la configuración de la automatización o a Conexiones con el resultado. */
export function urlVueltaFB(resultado: string, para: string) {
  if (resultado === "conectada" && para) return new URL(`/automatizaciones/${para}/configurar`, URL_APP);
  const url = new URL("/conexiones", URL_APP);
  url.searchParams.set("messenger", resultado);
  if (para) url.searchParams.set("para", para);
  return url;
}

async function json(respuesta: Response) {
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok || datos?.error) {
    throw new Error(`Facebook respondió ${respuesta.status}: ${datos?.error?.message ?? ""}`);
  }
  return datos;
}

const get = async (ruta: string, params: Record<string, string>) =>
  json(await fetch(`${URL_GRAPH}${ruta}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(15_000) }));

export interface PaginaFacebook {
  id: string;
  nombre: string;
  /** La cuenta profesional de Instagram vinculada a la página (si tiene). */
  instagram?: { id: string; usuario: string };
}

export interface PaginaConToken extends PaginaFacebook {
  token: string;
}

/** El permiso de la persona que conectó, para elegir una página. */
export interface PermisoUsuario {
  token: string;
  permisos: string[];
}

/** Del código de la vuelta al permiso largo de la persona, con los permisos que dio. */
export async function permisoDelUsuario(codigo: string, vuelta = URL_CALLBACK_MESSENGER): Promise<PermisoUsuario> {
  const corto = await get("/oauth/access_token", {
    client_id: APP_ID,
    client_secret: APP_SECRET,
    redirect_uri: vuelta,
    code: codigo,
  });
  const largo = await get("/oauth/access_token", {
    grant_type: "fb_exchange_token",
    client_id: APP_ID,
    client_secret: APP_SECRET,
    fb_exchange_token: corto.access_token,
  });
  const token: string = largo.access_token;
  const otorgados = await get("/me/permissions", { access_token: token });
  const permisos = ((otorgados.data ?? []) as { permission: string; status: string }[])
    .filter((p) => p.status === "granted")
    .map((p) => p.permission);
  return { token, permisos };
}

export function faltanPermisos(permisos: string[]) {
  return !PERMISOS_MESSENGER.every((p) => permisos.includes(p));
}

/**
 * Las páginas donde la persona puede responder mensajes, con su token. Con
 * conInstagram, también la cuenta de Instagram vinculada a cada una (hace
 * falta el permiso instagram_basic).
 */
export async function paginasConToken(tokenUsuario: string, conInstagram = false): Promise<PaginaConToken[]> {
  const paginas: PaginaConToken[] = [];
  const campos = `id,name,access_token,tasks${conInstagram ? ",instagram_business_account{id,username}" : ""}`;
  let params: Record<string, string> | null = { fields: campos, limit: "100", access_token: tokenUsuario };
  for (let vuelta = 0; params && vuelta < 5; vuelta++) {
    const r = await get("/me/accounts", params);
    for (const p of (r.data ?? []) as {
      id: string;
      name?: string;
      access_token?: string;
      tasks?: string[];
      instagram_business_account?: { id?: string; username?: string };
    }[]) {
      // Sin la tarea MESSAGING en la página, Meta no le deja responder.
      if (!p.access_token || (p.tasks && !p.tasks.includes("MESSAGING"))) continue;
      const ig = p.instagram_business_account;
      paginas.push({
        id: String(p.id),
        nombre: String(p.name ?? ""),
        token: p.access_token,
        ...(ig?.id ? { instagram: { id: String(ig.id), usuario: String(ig.username ?? "") } } : {}),
      });
    }
    const siguiente: string | undefined = r.paging?.cursors?.after;
    params = r.paging?.next && siguiente ? { ...params, after: siguiente } : null;
  }
  return paginas;
}

export async function paginasDelUsuario(tokenUsuario: string): Promise<PaginaFacebook[]> {
  return (await paginasConToken(tokenUsuario)).map(({ id, nombre }) => ({ id, nombre }));
}

export interface PaginaConectada extends PaginaFacebook {
  /** Token de la página: el que usa n8n para responder. */
  token: string;
  permisos: string[];
}

/** Suscribe la página elegida a los avisos de mensajes y devuelve su token. */
export async function conectarPagina(permiso: PermisoUsuario, paginaId: string, conInstagram = false): Promise<PaginaConectada> {
  const pagina = (await paginasConToken(permiso.token, conInstagram)).find((p) => p.id === paginaId);
  if (!pagina) throw new Error("La página no está entre las que administra la cuenta");
  // Sin esto, Meta no avisa de los mensajes nuevos de esta página (ni de su
  // cuenta de Instagram: los de Instagram llegan si la app está suscripta a la página).
  await json(
    await fetch(
      `${URL_GRAPH}/${encodeURIComponent(pagina.id)}/subscribed_apps?${new URLSearchParams({
        subscribed_fields: "messages",
        access_token: pagina.token,
      })}`,
      { method: "POST", signal: AbortSignal.timeout(15_000) },
    ),
  );
  return { ...pagina, permisos: permiso.permisos };
}

/*
  La cookie con el permiso del usuario mientras elige la página: cifrada con
  AES-256-GCM y una clave que sale de N8N_CALLBACK_SECRET (nunca va en claro
  al navegador).
*/
function clave() {
  const secreto = process.env.N8N_CALLBACK_SECRET;
  if (!secreto) throw new Error("Falta N8N_CALLBACK_SECRET");
  return createHash("sha256").update(`messenger:${secreto}`).digest();
}

export interface Eleccion {
  permiso: PermisoUsuario;
  para: string;
  paginas: PaginaFacebook[];
}

export function cifrarEleccion(eleccion: Eleccion) {
  const iv = randomBytes(12);
  const cifrador = createCipheriv("aes-256-gcm", clave(), iv);
  const cuerpo = Buffer.concat([cifrador.update(JSON.stringify(eleccion), "utf8"), cifrador.final()]);
  return [iv, cifrador.getAuthTag(), cuerpo].map((b) => b.toString("base64url")).join(".");
}

export function descifrarEleccion(valor: string | undefined): Eleccion | null {
  if (!valor) return null;
  try {
    const [iv, etiqueta, cuerpo] = valor.split(".").map((p) => Buffer.from(p, "base64url"));
    const descifrador = createDecipheriv("aes-256-gcm", clave(), iv);
    descifrador.setAuthTag(etiqueta);
    return JSON.parse(Buffer.concat([descifrador.update(cuerpo), descifrador.final()]).toString("utf8"));
  } catch {
    return null;
  }
}
