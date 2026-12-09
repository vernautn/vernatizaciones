import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_CLAVE_PUBLICA, SUPABASE_URL } from "./config";

const RUTAS_PRIVADAS = [
  "/inicio",
  "/automatizaciones",
  "/activas",
  "/mensajes",
  "/indicadores",
  "/conexiones",
  "/historial",
  "/onboarding",
  "/nueva-contrasena",
];

function esPrivada(ruta: string) {
  return RUTAS_PRIVADAS.some((r) => ruta === r || ruta.startsWith(`${r}/`));
}

/**
 * Refresca la sesión de Supabase en cada pedido y hace la verificación
 * rápida de acceso: sin sesión, las pantallas internas llevan a /ingresar.
 * (La protección real de los datos la hace RLS en la base.)
 */
export async function actualizarSesion(request: NextRequest) {
  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_CLAVE_PUBLICA, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesParaGuardar, headers) {
        cookiesParaGuardar.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        cookiesParaGuardar.forEach(({ name, value, options }) =>
          respuesta.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([clave, valor]) => respuesta.headers.set(clave, valor));
      },
    },
  });

  // No poner código entre createServerClient y getClaims (lo pide Supabase).
  const { data } = await supabase.auth.getClaims();
  const conSesion = Boolean(data?.claims);
  const ruta = request.nextUrl.pathname;

  // Sin sesión, las pantallas internas llevan a /ingresar. Con sesión, la
  // página de inicio pública lleva al panel (el panel manda al onboarding si falta la empresa).
  const destino = !conSesion && esPrivada(ruta) ? "/ingresar" : conSesion && ruta === "/" ? "/inicio" : null;
  if (destino) {
    const url = request.nextUrl.clone();
    url.pathname = destino;
    url.search = "";
    const redireccion = NextResponse.redirect(url);
    respuesta.cookies.getAll().forEach((c) => redireccion.cookies.set(c));
    return redireccion;
  }

  return respuesta;
}
