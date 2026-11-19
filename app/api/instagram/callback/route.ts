import { NextResponse, type NextRequest } from "next/server";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { contexto } from "@/lib/datos/contexto";
import { guardarConexionInstagram } from "@/lib/instagram/conexion";
import {
  COOKIE_CUENTAS_IG,
  COOKIE_ESTADO_IG,
  RUTA_COOKIE_ESTADO_IG,
  URL_APP,
  conectarCuentaInstagram,
  cuentasDelUsuario,
  faltanPermisosInstagram,
  permisoParaInstagram,
  urlVueltaIG,
} from "@/lib/instagram/oauth";
import { cifrarEleccion } from "@/lib/messenger/oauth";

/**
 * Vuelta de la pantalla de permisos de Facebook para conectar Instagram (una
 * «URL de redireccionamiento de OAuth válida» de la app de Meta). Con una sola
 * cuenta de Instagram, la conecta; con varias, la persona elige en Conexiones
 * (/api/instagram/cuentas).
 */
export async function GET(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const cookie = request.cookies.get(COOKIE_ESTADO_IG)?.value;

  // Si Facebook volvió a otra dirección (un túnel https en desarrollo), el
  // navegador no manda la cookie: se pasa una vez a la dirección de la web.
  if (!cookie && !searchParams.has("rebote")) {
    const vuelta = new URL(pathname, URL_APP);
    searchParams.forEach((valor, clave) => vuelta.searchParams.set(clave, valor));
    vuelta.searchParams.set("rebote", "1");
    return NextResponse.redirect(vuelta);
  }

  const [estado = "", paraCookie = ""] = (cookie ?? "").split(".");
  const para = obtenerAutomatizacion(paraCookie)?.slug ?? "";

  function volver(resultado: "conectada" | "elegir" | "cancelado" | "permisos" | "sin-cuentas" | "en-uso" | "error") {
    const respuesta = NextResponse.redirect(urlVueltaIG(resultado, resultado === "elegir" ? "" : para));
    respuesta.cookies.delete({ name: COOKIE_ESTADO_IG, path: RUTA_COOKIE_ESTADO_IG });
    return respuesta;
  }

  // Sin la cookie (o con otro state), la vuelta no salió de este navegador.
  if (!estado || searchParams.get("state") !== estado) return volver("error");
  const codigo = searchParams.get("code")?.replace(/#_$/, "");
  if (!codigo) return volver(searchParams.get("error") ? "cancelado" : "error");

  const ctx = await contexto();
  if (!ctx) return NextResponse.redirect(new URL("/ingresar", URL_APP));

  try {
    const permiso = await permisoParaInstagram(codigo);
    // Sin el permiso de mensajes, la automatización no puede responder.
    if (faltanPermisosInstagram(permiso.permisos)) return volver("permisos");
    const cuentas = await cuentasDelUsuario(permiso.token);
    if (cuentas.length === 0) return volver("sin-cuentas");
    if (cuentas.length > 1) {
      const respuesta = volver("elegir");
      respuesta.cookies.set(COOKIE_CUENTAS_IG, cifrarEleccion({ permiso, para, paginas: cuentas }), {
        httpOnly: true,
        sameSite: "lax",
        secure: URL_APP.startsWith("https:"),
        path: RUTA_COOKIE_ESTADO_IG,
        maxAge: 10 * 60,
      });
      return respuesta;
    }
    await guardarConexionInstagram(ctx, await conectarCuentaInstagram(permiso, cuentas[0].id));
  } catch (e) {
    console.error("callback de Instagram", e);
    return volver((e as { code?: string })?.code === "23505" ? "en-uso" : "error");
  }
  return volver("conectada");
}
