import { NextResponse, type NextRequest } from "next/server";
import { contexto } from "@/lib/datos/contexto";
import { guardarConexionGoogle } from "@/lib/google/conexion";
import {
  COOKIE_ESTADO,
  RUTA_COOKIE_ESTADO,
  canjearCodigo,
  permisosFaltantes,
  revocarToken,
  urlConexiones,
} from "@/lib/google/oauth";

/**
 * Vuelta de la pantalla de permisos de Google (URI de redireccionamiento del
 * cliente OAuth). Canjea el código por tokens, comprueba que se hayan dado
 * todos los permisos y guarda la cuenta como credenciales de la empresa en n8n.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const [estado = "", para = ""] = (request.cookies.get(COOKIE_ESTADO)?.value ?? "").split(".");

  function volver(resultado: "conectada" | "cancelado" | "permisos" | "error") {
    const respuesta = NextResponse.redirect(urlConexiones(origin, resultado, para));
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

  // En la pantalla de Google se pueden destildar permisos: sin todos, no sirve.
  if (permisosFaltantes(autorizacion.tokens.scope).length > 0) {
    await revocarToken(autorizacion.tokens.refresh_token);
    return volver("permisos");
  }

  try {
    await guardarConexionGoogle(ctx, autorizacion);
  } catch (e) {
    console.error("callback de Google (guardar)", e);
    await revocarToken(autorizacion.tokens.refresh_token);
    return volver("error");
  }
  return volver("conectada");
}
