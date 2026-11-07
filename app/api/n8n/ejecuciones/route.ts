import { z } from "zod";
import { CuerpoRegistro, anotarEjecucion } from "@/lib/n8n/registro";
import { secretoValido } from "@/lib/n8n/secreto";

/*
  n8n llama a este endpoint al terminar (o al fallar) cada ejecución, para que
  quede registrada en el Historial de la empresa. Lo que se hace con cada
  aviso está en lib/n8n/registro.ts (también lo usa el mantenimiento).

  POST /api/n8n/ejecuciones
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "resultado": "ok" | "error",
            "detalle": "texto breve", "n8n_ejecucion_id": "opcional",
            "clave": "opcional", "claves": "opcional, separadas por comas" }

  En lugar de automatizacion_id puede venir n8n_workflow_id: así avisa el
  workflow compartido de errores, que solo sabe qué workflow falló. Ese manda
  además "paso" (el nodo que falló), "error" y "modo" (cómo arrancó), y el
  detalle para el Historial se arma acá (lib/n8n/errores.ts).
*/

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
  const datos = CuerpoRegistro.safeParse(json);
  if (!datos.success) {
    return Response.json(
      { ok: false, error: "Datos inválidos", detalle: z.treeifyError(datos.error) },
      { status: 400 },
    );
  }

  const resultado = await anotarEjecucion(datos.data);
  if (!resultado.ok) {
    return Response.json({ ok: false, error: resultado.error }, { status: resultado.estado });
  }
  return Response.json(resultado, { status: 201 });
}
