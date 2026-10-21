import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Los endpoints de /api/n8n solo aceptan pedidos con el secreto compartido (header x-vz-secreto). */
export function secretoValido(request: Request) {
  const recibido = request.headers.get("x-vz-secreto");
  const esperado = process.env.N8N_CALLBACK_SECRET;
  if (!esperado || !recibido) return false;
  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}
