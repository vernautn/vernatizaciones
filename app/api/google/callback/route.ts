import { NextResponse, type NextRequest } from "next/server";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { contexto } from "@/lib/datos/contexto";
import { guardarConexionGoogle, googleUsable, leerConexionGoogle } from "@/lib/google/conexion";
import {
  COOKIE_ESTADO,
  RUTA_COOKIE_ESTADO,
  canjearCodigo,
  revocarToken,
  urlVuelta,
} from "@/lib/google/oauth";
import { PERMISOS_BASE, permisosFaltantes, permisosPara, separarPermisos } from "@/lib/google/permisos";
import { origenPublico } from "@/lib/origen";

/**
 * Vuelta de la pantalla de permisos de Google (URI de redireccionamiento del
 * cliente OAuth). Canjea el código por tokens, comprueba qué permisos se dieron
 * y guarda la cuenta como credenciales de la empresa en n8n.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = origenPublico(request);
  const [estado = "", paraCookie = ""] = (request.cookies.get(COOKIE_ESTADO)?.value ?? "").split(".");
  const para = obtenerAutomatizacion(paraCookie)?.slug ?? "";

  function volver(resultado: "conectada" | "cancelado" | "permisos" | "error") {
    const respuesta = NextResponse.redirect(urlVuelta(origin, resultado, para));
    respuesta.cookies.delete({ name: COOKIE_ESTADO, path: RUTA_COOKIE_ESTADO });
    return respuesta;
  }

  // Sin la cookie (o con otro state), la vuelta no salió de este navegador.
  if (!estado || searchParams.get("state") !== estado) return volver("error");
  if (searchParams.get("error")) return volver("cancelado");
  const codigo = searchParams.get("code");
  if (!codigo) return volver("error");

  const ctx = await contexto();
  if (!ctx) return NextResponse.redirect(new URL("/ingresar", origin));

  let autorizacion: Awaited<ReturnType<typeof canjearCodigo>>;
  try {
    autorizacion = await canjearCodigo(codigo);
  } catch (e) {
    console.error("callback de Google (canje)", e);
    return volver("error");
  }

  // Revocar anula todo el permiso de la empresa, también el de una conexión
  // anterior que funciona: solo se hace si no había ninguna.
  const habiaConexion = googleUsable(await leerConexionGoogle(ctx.empresaId));
  const otorgados = separarPermisos(autorizacion.tokens.scope);

  // En la pantalla de Google se pueden destildar permisos. Sin los básicos, no sirve.
  if (permisosFaltantes(otorgados, PERMISOS_BASE).length > 0) {
    if (!habiaConexion) await revocarToken(autorizacion.tokens.refresh_token);
    return volver("permisos");
  }

  try {
    await guardarConexionGoogle(ctx, autorizacion);
  } catch (e) {
    console.error("callback de Google (guardar)", e);
    if (!habiaConexion) await revocarToken(autorizacion.tokens.refresh_token);
    return volver("error");
  }

  // Con los básicos la conexión ya sirve; si faltan los de la automatización, se avisa.
  if (permisosFaltantes(otorgados, permisosPara(para)).length > 0) return volver("permisos");
  return volver("conectada");
}
