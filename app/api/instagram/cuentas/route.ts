import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { contexto } from "@/lib/datos/contexto";
import { guardarConexionInstagram } from "@/lib/instagram/conexion";
import { COOKIE_CUENTAS_IG, RUTA_COOKIE_ESTADO_IG, conectarCuentaInstagram } from "@/lib/instagram/oauth";
import { descifrarEleccion } from "@/lib/messenger/oauth";

/*
  Cuando la persona tiene varias cuentas de Instagram (en distintas páginas de
  Facebook): GET devuelve las cuentas para elegir (id de la página, nombre y
  @usuario) y POST { pagina } conecta la elegida. El permiso queda en la
  cookie cifrada que dejó el callback (10 minutos).
*/

export async function GET(request: NextRequest) {
  if (!(await contexto())) return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
  const eleccion = descifrarEleccion(request.cookies.get(COOKIE_CUENTAS_IG)?.value);
  if (!eleccion) return NextResponse.json({ paginas: [] });
  return NextResponse.json({ paginas: eleccion.paginas, para: eleccion.para });
}

const Pedido = z.object({ pagina: z.string().min(1).max(50) });

export async function POST(request: NextRequest) {
  const ctx = await contexto();
  if (!ctx) return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
  const eleccion = descifrarEleccion(request.cookies.get(COOKIE_CUENTAS_IG)?.value);
  if (!eleccion) {
    return NextResponse.json({ error: "Pasó demasiado tiempo. Volvé a tocar «Conectar Instagram»." }, { status: 410 });
  }
  const pedido = Pedido.safeParse(await request.json().catch(() => null));
  if (!pedido.success || !eleccion.paginas.some((p) => p.id === pedido.data.pagina)) {
    return NextResponse.json({ error: "Elegí una de las cuentas de la lista." }, { status: 400 });
  }

  try {
    await guardarConexionInstagram(ctx, await conectarCuentaInstagram(eleccion.permiso, pedido.data.pagina));
  } catch (e) {
    console.error("elegir la cuenta de Instagram", e);
    const enUso = (e as { code?: string })?.code === "23505";
    return NextResponse.json(
      {
        error: enUso
          ? "Esa cuenta de Instagram ya está conectada en otra empresa de vernatizaciones."
          : "No pudimos conectar la cuenta. Probá de nuevo en un rato.",
      },
      { status: enUso ? 409 : 502 },
    );
  }
  const respuesta = NextResponse.json({ ok: true, para: eleccion.para });
  respuesta.cookies.delete({ name: COOKIE_CUENTAS_IG, path: RUTA_COOKIE_ESTADO_IG });
  return respuesta;
}
