import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { contexto } from "@/lib/datos/contexto";
import {
  COOKIE_ESTADO,
  RUTA_COOKIE_ESTADO,
  googleConfigurado,
  urlAutorizacion,
  urlVuelta,
} from "@/lib/google/oauth";
import { permisosPara } from "@/lib/google/permisos";
import { motorConfigurado } from "@/lib/n8n/motor";
import { origenPublico } from "@/lib/origen";

/**
 * «Conectar cuenta de Google» y «Dar permisos»: lleva a la pantalla de
 * permisos de Google. ?para=<automatización> pide además los permisos extra
 * que necesita esa automatización y, al volver, sigue con su activación.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = origenPublico(request);
  const para = obtenerAutomatizacion(searchParams.get("para") ?? "")?.slug ?? "";

  if (!(await contexto())) return NextResponse.redirect(new URL("/ingresar", origin));
  // Sin n8n no hay dónde guardar la cuenta.
  if (!googleConfigurado || !motorConfigurado) {
    return NextResponse.redirect(urlVuelta(origin, "no-disponible", para));
  }

  const estado = randomBytes(24).toString("hex");
  const respuesta = NextResponse.redirect(urlAutorizacion(estado, permisosPara(para)));
  respuesta.cookies.set(COOKIE_ESTADO, `${estado}.${para}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https:"),
    path: RUTA_COOKIE_ESTADO,
    maxAge: 10 * 60,
  });
  return respuesta;
}
