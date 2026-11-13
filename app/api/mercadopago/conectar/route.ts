import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { contexto } from "@/lib/datos/contexto";
import {
  COOKIE_ESTADO_MP,
  RUTA_COOKIE_ESTADO_MP,
  mercadoPagoConfigurado,
  urlAutorizacion,
  urlVueltaMP,
} from "@/lib/mercadopago/oauth";
import { motorConfigurado } from "@/lib/n8n/motor";
import { origenPublico } from "@/lib/origen";

/**
 * «Conectar Mercado Pago»: lleva a la pantalla de autorización de Mercado
 * Pago. ?para=<automatización> vuelve después a su configuración.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = origenPublico(request);
  const para = obtenerAutomatizacion(searchParams.get("para") ?? "")?.slug ?? "";

  if (!(await contexto())) return NextResponse.redirect(new URL("/ingresar", origin));
  // Sin n8n no hay dónde guardar la cuenta.
  if (!mercadoPagoConfigurado || !motorConfigurado) {
    return NextResponse.redirect(urlVueltaMP("no-disponible", para));
  }

  const estado = randomBytes(24).toString("hex");
  const respuesta = NextResponse.redirect(urlAutorizacion(estado));
  respuesta.cookies.set(COOKIE_ESTADO_MP, `${estado}.${para}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https:"),
    path: RUTA_COOKIE_ESTADO_MP,
    maxAge: 10 * 60,
  });
  return respuesta;
}
