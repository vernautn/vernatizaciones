import { secretoValido } from "@/lib/n8n/secreto";
import { sincronizarTodo } from "@/lib/n8n/sincronizar";

/*
  Vuelve a armar todos los workflows de n8n desde las plantillas actuales.
  Correrlo después de cambiar una plantilla (scripts/sincronizar-workflows.mjs).

  POST /api/n8n/sincronizar
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
*/
export async function POST(request: Request) {
  if (!secretoValido(request)) {
    return Response.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }
  try {
    const resultados = await sincronizarTodo();
    return Response.json({ ok: resultados.every((r) => r.resultado !== "error"), resultados });
  } catch (e) {
    console.error("sincronizar", e);
    return Response.json({ ok: false, error: "No se pudo leer la base" }, { status: 500 });
  }
}
