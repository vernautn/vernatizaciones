import { NextResponse, type NextRequest } from "next/server";
import { contexto } from "@/lib/datos/contexto";
import { anotarPlanillaElegida, configuracionSelector, estadoPlanillas } from "@/lib/google/planillas-elegidas";

/*
  Selector de planillas de Google Drive (Google Picker).
  GET: lo que necesita el navegador para abrirlo y qué planillas ya eligió la empresa.
  POST: anota la planilla que eligió.
  Las claves que se mandan son públicas por naturaleza (id del cliente OAuth,
  clave de API del selector limitada a este dominio y número de proyecto).
*/

const SIN_CACHE = { "Cache-Control": "no-store" };

export async function GET() {
  const ctx = await contexto();
  if (!ctx) return NextResponse.json({ error: "sin sesión" }, { status: 401, headers: SIN_CACHE });
  const config = configuracionSelector();
  if (!config) return NextResponse.json({ disponible: false }, { headers: SIN_CACHE });
  const estado = await estadoPlanillas(ctx.empresaId);
  return NextResponse.json({ disponible: true, ...config, ...estado }, { headers: SIN_CACHE });
}

export async function POST(request: NextRequest) {
  const ctx = await contexto();
  if (!ctx) return NextResponse.json({ error: "sin sesión" }, { status: 401 });
  const cuerpo = (await request.json().catch(() => null)) as { archivoId?: unknown; nombre?: unknown } | null;
  const archivoId = typeof cuerpo?.archivoId === "string" ? cuerpo.archivoId : "";
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(archivoId)) {
    return NextResponse.json({ error: "planilla inválida" }, { status: 400 });
  }
  const nombre = typeof cuerpo?.nombre === "string" ? cuerpo.nombre : null;
  try {
    const ok = await anotarPlanillaElegida(ctx.empresaId, archivoId, nombre);
    if (!ok) return NextResponse.json({ error: "Google no está conectado" }, { status: 409 });
  } catch (e) {
    console.error("selector de planillas (anotar)", e);
    return NextResponse.json({ error: "no se pudo anotar" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
