import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { contexto } from "@/lib/datos/contexto";
import {
  COOKIE_ESTADO,
  RUTA_COOKIE_ESTADO,
  googleConfigurado,
  urlAutorizacion,
  urlConexiones,
} from "@/lib/google/oauth";
import { motorConfigurado } from "@/lib/n8n/motor";

/**
 * «Conectar cuenta de Google»: lleva a la pantalla de permisos de Google.
 * ?para=<automatización> vuelve a ofrecer seguir con esa activación.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const para = obtenerAutomatizacion(searchParams.get("para") ?? "")?.slug ?? "";

  if (!(await contexto())) return NextResponse.redirect(new URL("/ingresar", origin));
  // Sin n8n no hay dónde guardar la cuenta.
  if (!googleConfigurado || !motorConfigurado) {
    return NextResponse.redirect(urlConexiones(origin, "no-disponible", para));
  }

  const estado = randomBytes(24).toString("hex");
  const respuesta = NextResponse.redirect(urlAutorizacion(estado));
  respuesta.cookies.set(COOKIE_ESTADO, `${estado}.${para}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https:"),
    path: RUTA_COOKIE_ESTADO,
    maxAge: 10 * 60,
  });
  return respuesta;
}
