/*
  Para saber si la web está levantada (lo consultan Docker y el monitoreo de
  producción). No toca la base ni n8n y no dice nada de la instalación.
*/
export function GET() {
  return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
