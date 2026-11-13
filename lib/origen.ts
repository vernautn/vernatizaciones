import type { NextRequest } from "next/server";

/*
  La dirección pública de la web, para armar redirecciones. Detrás de un proxy
  (Caddy, el túnel de ngrok) el pedido llega a la web como «0.0.0.0:3000», y
  redirigir ahí deja al visitante en una página que no existe. Si está
  NEXT_PUBLIC_URL_APP (siempre, en producción), manda esa; si no, la del pedido.
*/
const URL_APP = (process.env.NEXT_PUBLIC_URL_APP || "").replace(/\/+$/, "");

export function origenPublico(request: NextRequest) {
  if (URL_APP) {
    try {
      return new URL(URL_APP).origin;
    } catch {
      // Mal escrita: se usa la del pedido.
    }
  }
  return request.nextUrl.origin;
}
