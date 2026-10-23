import "server-only";

/*
  WhatsApp Cloud API (Meta). La web solo la usa para comprobar los datos al
  conectar; los mensajes los responde n8n con la credencial de la empresa.

  Por ahora la empresa pega el identificador del número y un token de acceso
  (Meta for Developers → su app → WhatsApp → Configuración de la API). Para
  clientes reales esto pasa a ser el «registro insertado» de Meta (etapa 7).
*/

export const VERSION_GRAPH = "v23.0";
export const URL_GRAPH = `https://graph.facebook.com/${VERSION_GRAPH}`;

/** Comprueba que el token sirve para ese número y devuelve cómo se muestra el número. */
export async function datosDelNumero(numeroId: string, token: string): Promise<{ numero: string; nombre: string }> {
  const respuesta = await fetch(
    `${URL_GRAPH}/${encodeURIComponent(numeroId)}?fields=display_phone_number,verified_name`,
    { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) },
  );
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    throw new ErrorWhatsApp(respuesta.status, datos?.error?.message ?? "");
  }
  return { numero: datos.display_phone_number ?? numeroId, nombre: datos.verified_name ?? "" };
}

export class ErrorWhatsApp extends Error {
  constructor(
    readonly estado: number,
    mensaje: string,
  ) {
    super(`WhatsApp respondió ${estado}: ${mensaje}`);
  }
}
