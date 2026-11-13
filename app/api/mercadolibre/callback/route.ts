import { NextResponse, type NextRequest } from "next/server";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { contexto } from "@/lib/datos/contexto";
import { guardarConexionMercadoLibre } from "@/lib/mercadolibre/conexion";
import {
  COOKIE_ESTADO_ML,
  RUTA_COOKIE_ESTADO_ML,
  URL_APP,
  canjearCodigo,
  urlVueltaML,
} from "@/lib/mercadolibre/oauth";

/**
 * Vuelta de la pantalla de autorización de Mercado Libre (la «URL de
 * redireccionamiento» de la aplicación). Canjea el código por tokens y guarda
 * la cuenta como credencial de la empresa en n8n.
 */
export async function GET(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const cookie = request.cookies.get(COOKIE_ESTADO_ML)?.value;

  // Si Mercado Libre volvió a otra dirección (un túnel https en desarrollo),
  // el navegador no manda la cookie: se pasa una vez a la dirección de la web,
  // que es donde están la sesión y la cookie. (El túnel puede reescribir el
  // Host, así que no alcanza con comparar la dirección.)
  if (!cookie && !searchParams.has("rebote")) {
    const vuelta = new URL(pathname, URL_APP);
    searchParams.forEach((valor, clave) => vuelta.searchParams.set(clave, valor));
    vuelta.searchParams.set("rebote", "1");
    return NextResponse.redirect(vuelta);
  }

  const [estado = "", paraCookie = ""] = (cookie ?? "").split(".");
  const para = obtenerAutomatizacion(paraCookie)?.slug ?? "";

  function volver(resultado: "conectada" | "cancelado" | "en-uso" | "error") {
    const respuesta = NextResponse.redirect(urlVueltaML(resultado, para));
    respuesta.cookies.delete({ name: COOKIE_ESTADO_ML, path: RUTA_COOKIE_ESTADO_ML });
    return respuesta;
  }

  // Sin la cookie (o con otro state), la vuelta no salió de este navegador.
  if (!estado || searchParams.get("state") !== estado) return volver("error");
  const codigo = searchParams.get("code");
  if (!codigo) return volver(searchParams.get("error") ? "cancelado" : "error");

  const ctx = await contexto();
  if (!ctx) return NextResponse.redirect(new URL("/ingresar", URL_APP));

  try {
    await guardarConexionMercadoLibre(ctx, await canjearCodigo(codigo));
  } catch (e) {
    console.error("callback de Mercado Libre", e);
    // 23505: esa cuenta ya está conectada en otra empresa.
    return volver((e as { code?: string })?.code === "23505" ? "en-uso" : "error");
  }
  return volver("conectada");
}
