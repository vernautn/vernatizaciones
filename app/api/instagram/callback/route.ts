import { NextResponse, type NextRequest } from "next/server";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { contexto } from "@/lib/datos/contexto";
import { guardarConexionInstagram } from "@/lib/instagram/conexion";
import {
  COOKIE_ESTADO_IG,
  PERMISOS_INSTAGRAM,
  RUTA_COOKIE_ESTADO_IG,
  URL_APP,
  conectarCuenta,
  urlVueltaIG,
} from "@/lib/instagram/oauth";

/**
 * Vuelta de la pantalla de permisos de Instagram (la «URL de
 * redireccionamiento de OAuth» de la app de Meta). Consigue el permiso largo,
 * suscribe la cuenta a los avisos de mensajes y la guarda como credencial de
 * la empresa en n8n.
 */
export async function GET(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const cookie = request.cookies.get(COOKIE_ESTADO_IG)?.value;

  // Si Instagram volvió a otra dirección (un túnel https en desarrollo), el
  // navegador no manda la cookie: se pasa una vez a la dirección de la web.
  if (!cookie && !searchParams.has("rebote")) {
    const vuelta = new URL(pathname, URL_APP);
    searchParams.forEach((valor, clave) => vuelta.searchParams.set(clave, valor));
    vuelta.searchParams.set("rebote", "1");
    return NextResponse.redirect(vuelta);
  }

  const [estado = "", paraCookie = ""] = (cookie ?? "").split(".");
  const para = obtenerAutomatizacion(paraCookie)?.slug ?? "";

  function volver(resultado: "conectada" | "cancelado" | "permisos" | "error") {
    const respuesta = NextResponse.redirect(urlVueltaIG(resultado, para));
    respuesta.cookies.delete({ name: COOKIE_ESTADO_IG, path: RUTA_COOKIE_ESTADO_IG });
    return respuesta;
  }

  // Sin la cookie (o con otro state), la vuelta no salió de este navegador.
  if (!estado || searchParams.get("state") !== estado) return volver("error");
  // Instagram a veces agrega «#_» al final del código.
  const codigo = searchParams.get("code")?.replace(/#_$/, "");
  if (!codigo) return volver(searchParams.get("error") ? "cancelado" : "error");

  const ctx = await contexto();
  if (!ctx) return NextResponse.redirect(new URL("/ingresar", URL_APP));

  try {
    const cuenta = await conectarCuenta(codigo);
    // Sin el permiso de mensajes, la automatización no puede responder.
    if (cuenta.permisos.length > 0 && !PERMISOS_INSTAGRAM.every((p) => cuenta.permisos.includes(p))) {
      return volver("permisos");
    }
    await guardarConexionInstagram(ctx, cuenta);
  } catch (e) {
    console.error("callback de Instagram", e);
    return volver("error");
  }
  return volver("conectada");
}
