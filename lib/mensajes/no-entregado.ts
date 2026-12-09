/*
  Por qué Meta no entregó una respuesta de WhatsApp, dicho para la empresa.
  WhatsApp acepta el envío y después manda un aviso «failed» con el código.
  Pura y sin dependencias (prueba: lib/mensajes/no-entregado.test.ts).
*/

export interface ErrorDeEntrega {
  code?: number;
  title?: string;
  error_data?: { details?: string };
}

const MOTIVOS: Record<number, string> = {
  131031: "Meta restringió la cuenta de WhatsApp del negocio (hay que verificar el negocio en Meta).",
  131047: "Pasaron más de 24 horas desde el último mensaje del cliente: WhatsApp solo deja responder dentro de ese plazo.",
  131026: "No se le pudo entregar al cliente (puede que ese número no tenga WhatsApp o que tenga una versión vieja).",
  131030: "Ese número no está en la lista de números de prueba autorizados de Meta.",
  131049: "Meta no lo entregó para no saturar al cliente de mensajes.",
  131042: "Hay un problema con el método de pago de la cuenta de WhatsApp en Meta.",
  130472: "El cliente está participando de una prueba de Meta y no recibe estos mensajes.",
};

/** El motivo para mostrar en la bandeja (hasta 300 caracteres). */
export function motivoNoEntregado(errores: ErrorDeEntrega[] | undefined): string {
  const e = errores?.[0];
  const conocido = e?.code !== undefined ? MOTIVOS[e.code] : undefined;
  const texto =
    conocido ??
    (e
      ? `WhatsApp no lo entregó${e.code ? ` (código ${e.code}` + (e.title ? `: ${e.title})` : ")") : e.title ? ` (${e.title})` : ""}.`
      : "WhatsApp no lo entregó y no dijo por qué.");
  return texto.slice(0, 300);
}
