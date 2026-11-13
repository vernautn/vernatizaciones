import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { contexto } from "@/lib/datos/contexto";
import {
  COOKIE_ESTADO_IG,
  RUTA_COOKIE_ESTADO_IG,
  instagramConfigurado,
  urlAutorizacion,
  urlVueltaIG,
} from "@/lib/instagram/oauth";
import { motorConfigurado } from "@/lib/n8n/motor";
import { origenPublico } from "@/lib/origen";

/**
 * «Conectar Instagram»: lleva a la pantalla de permisos de Instagram.
 * ?para=<automatización> vuelve después a su configuración.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = origenPublico(request);
  const para = obtenerAutomatizacion(searchParams.get("para") ?? "")?.slug ?? "";

  if (!(await contexto())) return NextResponse.redirect(new URL("/ingresar", origin));
  // Sin n8n no hay dónde guardar la cuenta.
  if (!instagramConfigurado || !motorConfigurado) {
    return NextResponse.redirect(urlVueltaIG("no-disponible", para));
  }

  const estado = randomBytes(24).toString("hex");
  const respuesta = NextResponse.redirect(urlAutorizacion(estado));
  respuesta.cookies.set(COOKIE_ESTADO_IG, `${estado}.${para}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https:"),
    path: RUTA_COOKIE_ESTADO_IG,
    maxAge: 10 * 60,
  });
  return respuesta;
}
