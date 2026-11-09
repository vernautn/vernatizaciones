import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { actualizarSesion } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // Sin Supabase configurado, la app usa los datos simulados de la etapa 1.
  if (!supabaseConfigurado) return NextResponse.next();
  return actualizarSesion(request);
}

export const config = {
  matcher: [
    // Todo menos archivos estáticos, imágenes, los endpoints de n8n, de Meta, de los
    // formularios web y de las páginas de reservas, turnos y presupuestos (no usan sesión) y las planillas modelo.
    "/((?!_next/static|_next/image|favicon.ico|api/n8n|api/formularios|api/meta|api/reservas|reservar/|api/turnos|turno/|api/presupuestos|presupuesto/|planillas-modelo|.*\\.(?:svg|png|jpg|jpeg|gif|webp|csv)$).*)",
  ],
};
