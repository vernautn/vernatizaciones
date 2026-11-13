import { NextResponse, type NextRequest } from "next/server";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { contexto } from "@/lib/datos/contexto";
import { guardarConexionMessenger } from "@/lib/messenger/conexion";
import {
  COOKIE_ESTADO_FB,
  COOKIE_PAGINAS,
  RUTA_COOKIE_FB,
  URL_APP,
  cifrarEleccion,
  conectarPagina,
  faltanPermisos,
  paginasDelUsuario,
  permisoDelUsuario,
  urlVueltaFB,
} from "@/lib/messenger/oauth";

/**
 * Vuelta de la pantalla de permisos de Facebook (la «URL de redireccionamiento
 * de OAuth válida» de la app de Meta). Con una sola página, la conecta; con
 * varias, la persona elige en Conexiones (/api/messenger/paginas).
 */
export async function GET(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const cookie = request.cookies.get(COOKIE_ESTADO_FB)?.value;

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
  const seguro = URL_APP.startsWith("https:");

  function volver(resultado: "conectada" | "elegir" | "cancelado" | "permisos" | "sin-paginas" | "en-uso" | "error") {
    const respuesta = NextResponse.redirect(urlVueltaFB(resultado, resultado === "elegir" ? "" : para));
    respuesta.cookies.delete({ name: COOKIE_ESTADO_FB, path: RUTA_COOKIE_FB });
    return respuesta;
  }

  // Sin la cookie (o con otro state), la vuelta no salió de este navegador.
  if (!estado || searchParams.get("state") !== estado) return volver("error");
  const codigo = searchParams.get("code")?.replace(/#_$/, "");
  if (!codigo) return volver(searchParams.get("error") ? "cancelado" : "error");

  const ctx = await contexto();
  if (!ctx) return NextResponse.redirect(new URL("/ingresar", URL_APP));

  try {
    const permiso = await permisoDelUsuario(codigo);
    // Sin el permiso de mensajes, la automatización no puede responder.
    if (faltanPermisos(permiso.permisos)) return volver("permisos");
    const paginas = await paginasDelUsuario(permiso.token);
    if (paginas.length === 0) return volver("sin-paginas");
    if (paginas.length > 1) {
      const respuesta = volver("elegir");
      respuesta.cookies.set(COOKIE_PAGINAS, cifrarEleccion({ permiso, para, paginas }), {
        httpOnly: true,
        sameSite: "lax",
        secure: seguro,
        path: RUTA_COOKIE_FB,
        maxAge: 10 * 60,
      });
      return respuesta;
    }
    await guardarConexionMessenger(ctx, await conectarPagina(permiso, paginas[0].id));
  } catch (e) {
    console.error("callback de Facebook", e);
    return volver((e as { code?: string })?.code === "23505" ? "en-uso" : "error");
  }
  return volver("conectada");
}
