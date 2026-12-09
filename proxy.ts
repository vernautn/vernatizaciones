import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { actualizarSesion } from "@/lib/supabase/proxy";

/**
  Los endpoints que usa n8n (/api/n8n/*) son internos: n8n le habla a la web
  por la red privada. Con Caddy delante (docker-compose) Caddy los corta; en
  Railway no hay nada delante, así que con SOLO_RED_INTERNA=1 la web responde
  404 a los que no llegan por la red privada (host *.railway.internal) ni desde
  la misma máquina. Igual exigen la clave interna: esto es una capa más.
*/
function esPedidoInterno(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "").toLowerCase();
  return host.endsWith(".railway.internal") || host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/n8n/")) {
    if (process.env.SOLO_RED_INTERNA === "1" && !esPedidoInterno(request)) {
      return new NextResponse("Not Found", { status: 404 });
    }
    return NextResponse.next();
  }
  // Sin Supabase configurado, la app usa los datos simulados de la etapa 1.
  if (!supabaseConfigurado) return NextResponse.next();
  return actualizarSesion(request);
}

export const config = {
  matcher: [
    // Todo menos archivos estáticos, imágenes, los endpoints de Meta, de los
    // formularios web y de las páginas de reservas, turnos, presupuestos, bajas y pagos a proveedores (no usan sesión) y las planillas modelo.
    // /api/n8n pasa solo para el control de SOLO_RED_INTERNA (sin sesión).
    "/((?!_next/static|_next/image|favicon.ico|api/formularios|api/meta|api/reservas|reservar/|api/turnos|turno/|api/presupuestos|presupuesto/|api/bajas|baja/|api/pagos|pagos/|planillas-modelo|.*\\.(?:svg|png|jpg|jpeg|gif|webp|csv)$).*)",
  ],
};
