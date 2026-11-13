import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { contexto } from "@/lib/datos/contexto";
import { guardarConexionMessenger } from "@/lib/messenger/conexion";
import { COOKIE_PAGINAS, RUTA_COOKIE_FB, conectarPagina, descifrarEleccion } from "@/lib/messenger/oauth";

/*
  Cuando la persona administra varias páginas de Facebook: GET devuelve las
  páginas para elegir (solo id y nombre) y POST { pagina } conecta la elegida.
  El permiso queda en la cookie cifrada que dejó el callback (10 minutos).
*/

export async function GET(request: NextRequest) {
  if (!(await contexto())) return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
  const eleccion = descifrarEleccion(request.cookies.get(COOKIE_PAGINAS)?.value);
  if (!eleccion) return NextResponse.json({ paginas: [] });
  return NextResponse.json({ paginas: eleccion.paginas, para: eleccion.para });
}

const Pedido = z.object({ pagina: z.string().min(1).max(50) });

export async function POST(request: NextRequest) {
  const ctx = await contexto();
  if (!ctx) return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
  const eleccion = descifrarEleccion(request.cookies.get(COOKIE_PAGINAS)?.value);
  if (!eleccion) {
    return NextResponse.json({ error: "Pasó demasiado tiempo. Volvé a tocar «Conectar Facebook»." }, { status: 410 });
  }
  const pedido = Pedido.safeParse(await request.json().catch(() => null));
  if (!pedido.success || !eleccion.paginas.some((p) => p.id === pedido.data.pagina)) {
    return NextResponse.json({ error: "Elegí una de las páginas de la lista." }, { status: 400 });
  }

  try {
    await guardarConexionMessenger(ctx, await conectarPagina(eleccion.permiso, pedido.data.pagina));
  } catch (e) {
    console.error("elegir la página de Facebook", e);
    const enUso = (e as { code?: string })?.code === "23505";
    return NextResponse.json(
      {
        error: enUso
          ? "Esa página ya está conectada en otra empresa de vernatizaciones."
          : "No pudimos conectar la página. Probá de nuevo en un rato.",
      },
      { status: enUso ? 409 : 502 },
    );
  }
  const respuesta = NextResponse.json({ ok: true, para: eleccion.para });
  respuesta.cookies.delete({ name: COOKIE_PAGINAS, path: RUTA_COOKIE_FB });
  return respuesta;
}
