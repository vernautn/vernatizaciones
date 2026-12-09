import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { origenPublico } from "@/lib/origen";

/**
 * Destino del link del mail de confirmación de Supabase.
 * Cambia el código (o el token) por una sesión y entra a la app.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = origenPublico(request);
  const codigo = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const tipo = searchParams.get("type") as EmailOtpType | null;

  const supabase = await supabaseServidor();
  let ok = false;
  if (codigo) {
    ok = !(await supabase.auth.exchangeCodeForSession(codigo)).error;
  } else if (tokenHash && tipo) {
    ok = !(await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash })).error;
  }

  // A dónde seguir (el link de «Olvidé mi contraseña» lleva a /nueva-contrasena). Solo rutas propias.
  const siguiente = searchParams.get("siguiente");
  const destino = siguiente && /^\/[a-z0-9-]+$/.test(siguiente) ? siguiente : "/";
  const error = siguiente === "/nueva-contrasena" ? "recuperacion" : "confirmacion";

  return NextResponse.redirect(new URL(ok ? destino : `/ingresar?error=${error}`, origin));
}
