import { z } from "zod";
import { planillasDeEmpresa } from "@/lib/n8n/planillas-empresa";
import { secretoValido } from "@/lib/n8n/secreto";

/*
  Las planillas que usa la empresa en sus automatizaciones
  (lib/n8n/planillas-empresa.ts), para «Revisión de tus planillas» y
  «Copia de seguridad de tus planillas».

  POST /api/n8n/planillas
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>" }
  Resp.:  { empresa, planillas: [{ id, usos: [{ automatizacion, campo, gid, columnas, pausada }] }] }
*/

const Cuerpo = z.object({ automatizacion_id: z.uuid() });

export async function POST(request: Request) {
  if (!secretoValido(request)) {
    return Response.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ ok: false, error: "El cuerpo tiene que ser JSON" }, { status: 400 });
  }
  const datos = Cuerpo.safeParse(json);
  if (!datos.success) return Response.json({ ok: false, error: "Datos inválidos" }, { status: 400 });

  try {
    const resultado = await planillasDeEmpresa(datos.data.automatizacion_id);
    if (!resultado) return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
    return Response.json({ ok: true, ...resultado });
  } catch (e) {
    console.error("planillas", e);
    return Response.json({ ok: false, error: "No se pudo leer la base" }, { status: 500 });
  }
}
