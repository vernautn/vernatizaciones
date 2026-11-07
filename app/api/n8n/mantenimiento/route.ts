import { correrMantenimiento } from "@/lib/n8n/mantenimiento";
import { secretoValido } from "@/lib/n8n/secreto";

/*
  Mantenimiento automático (lib/n8n/mantenimiento.ts): recupera lo que quedó
  sin anotar, actualiza las últimas vueltas, corre los reintentos y manda lo
  que quedó esperando. Lo llama cada 5 minutos el workflow compartido
  «vernatizaciones · mantenimiento» de n8n.

  POST /api/n8n/mantenimiento
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Resp.:  un resumen de lo que hizo cada paso.
*/
export async function POST(request: Request) {
  if (!secretoValido(request)) {
    return Response.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }
  return Response.json(await correrMantenimiento());
}
