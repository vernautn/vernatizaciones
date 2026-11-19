import "server-only";
import {
  APP_ID,
  conectarPagina,
  messengerConfigurado,
  paginasConToken,
  permisoDelUsuario,
  urlDialogoFacebook,
  type PaginaFacebook,
  type PermisoUsuario,
} from "@/lib/messenger/oauth";

/*
  Conexión con la cuenta profesional de Instagram de la empresa, por el
  inicio de sesión de Facebook («API de Instagram con inicio de sesión de
  Facebook»: las apps nuevas de Meta no tienen el de Instagram). La cuenta
  tiene que estar vinculada a una página de Facebook que administre quien
  conecta. Es la misma app de Meta que Messenger (META_APP_ID y
  META_APP_SECRET), con otra configuración de inicio de sesión
  (INSTAGRAM_CONFIG_ID) que pide los permisos de Instagram.

  Recorrido (/api/instagram/conectar y /callback): código → permiso largo del
  usuario → sus páginas con su cuenta de Instagram → token de la página
  elegida (no vence) → suscripción de la página a los avisos de mensajes
  (sin eso no llegan los de Instagram) → credencial de n8n. Con varias
  cuentas, la persona elige en Conexiones (/api/instagram/cuentas, misma
  cookie cifrada que Messenger).

  En Meta for Developers → la app → Inicio de sesión con Facebook para
  empresas → Configuración, la «URL de redireccionamiento de OAuth válida»
  tiene que incluir URL_CALLBACK_INSTAGRAM. Los avisos llegan al mismo
  webhook (/api/meta/webhook) con object «instagram»: la app tiene que estar
  suscripta a ese objeto con el campo «messages».
*/

const CONFIG_ID = process.env.INSTAGRAM_CONFIG_ID ?? "";
export const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "http://localhost:3000").replace(/\/+$/, "");

export const URL_CALLBACK_INSTAGRAM = process.env.INSTAGRAM_REDIRECT_URI || `${URL_APP}/api/instagram/callback`;
export const instagramConfigurado = messengerConfigurado && Boolean(APP_ID);

/** Lo mínimo para ver la cuenta, suscribir la página y responder los mensajes. */
export const PERMISOS_INSTAGRAM = ["instagram_basic", "instagram_manage_messages", "pages_show_list", "pages_manage_metadata"];
// instagram_content_publish: para «Publicaciones programadas en Instagram» (no es obligatorio para los mensajes).
const PERMISOS_PEDIDOS = [...PERMISOS_INSTAGRAM, "instagram_content_publish", "pages_read_engagement", "business_management"];

/** Cookie con el «state» del pedido (y la automatización desde la que se vino). */
export const COOKIE_ESTADO_IG = "vz_ig_oauth";
/** Cookie con las cuentas para elegir (cifrada, como la de Messenger). */
export const COOKIE_CUENTAS_IG = "vz_ig_cuentas";
export const RUTA_COOKIE_ESTADO_IG = "/api/instagram";

export function urlAutorizacion(estado: string) {
  return urlDialogoFacebook({ estado, vuelta: URL_CALLBACK_INSTAGRAM, configId: CONFIG_ID, permisos: PERMISOS_PEDIDOS });
}

/** A dónde volver: a la configuración de la automatización o a Conexiones con el resultado. */
export function urlVueltaIG(resultado: string, para: string) {
  if (resultado === "conectada" && para) return new URL(`/automatizaciones/${para}/configurar`, URL_APP);
  const url = new URL("/conexiones", URL_APP);
  url.searchParams.set("instagram", resultado);
  if (para) url.searchParams.set("para", para);
  return url;
}

export function permisoParaInstagram(codigo: string) {
  return permisoDelUsuario(codigo, URL_CALLBACK_INSTAGRAM);
}

export function faltanPermisosInstagram(permisos: string[]) {
  return !PERMISOS_INSTAGRAM.every((p) => permisos.includes(p));
}

/** Las páginas de la persona que tienen una cuenta profesional de Instagram vinculada. */
export async function cuentasDelUsuario(tokenUsuario: string): Promise<PaginaFacebook[]> {
  return (await paginasConToken(tokenUsuario, true))
    .filter((p) => p.instagram)
    .map(({ id, nombre, instagram }) => ({ id, nombre, instagram }));
}

export interface CuentaInstagram {
  /** Token de la página vinculada: el que usa n8n para responder y publicar. No vence. */
  token: string;
  /** Id de la cuenta profesional: el que llega en los avisos del webhook. */
  cuentaId: string;
  usuario: string;
  /** La página de Facebook vinculada. */
  paginaId: string;
  permisos: string[];
}

/** Suscribe la página de la cuenta elegida a los avisos y devuelve lo que se guarda. */
export async function conectarCuentaInstagram(permiso: PermisoUsuario, paginaId: string): Promise<CuentaInstagram> {
  const pagina = await conectarPagina(permiso, paginaId, true);
  if (!pagina.instagram) throw new Error("La página no tiene una cuenta de Instagram vinculada");
  return {
    token: pagina.token,
    cuentaId: pagina.instagram.id,
    usuario: pagina.instagram.usuario,
    paginaId: pagina.id,
    permisos: pagina.permisos,
  };
}
