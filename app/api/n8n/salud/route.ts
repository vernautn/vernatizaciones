import { z } from "zod";
import { informeDeSalud } from "@/lib/n8n/salud-empresa";
import { secretoValido } from "@/lib/n8n/secreto";

/*
  Para «Aviso de problemas en tus automatizaciones»: cómo vienen las demás
  automatizaciones de la empresa (lib/n8n/salud-empresa.ts).

  POST /api/n8n/salud
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid del aviso>" }
  Resp.:  { empresa, revisadas, fallas: [...], revisar: [...], masFallas, panel }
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
    const informe = await informeDeSalud(datos.data.automatizacion_id);
    if (!informe) return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
    return Response.json({ ok: true, ...informe });
  } catch (e) {
    console.error("salud", e);
    return Response.json({ ok: false, error: "No se pudo armar el informe" }, { status: 500 });
  }
}
