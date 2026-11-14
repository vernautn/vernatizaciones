import type { SlugAutomatizacion } from "./tipos";

/** Lo que ya funciona de verdad. Se van prendiendo en cada etapa. */
export const capacidades = {
  /**
   * Automatizaciones que n8n ya ejecuta (tienen plantilla en n8n/templates,
   * ver lib/n8n/plantillas.ts). Las demás se guardan y esperan su etapa.
   */
  motor: [
    "resumen-diario",
    "facturas-a-planilla",
    "seguimiento-clientes",
    "recordatorio-cobros",
    "pago-mercadopago-venta",
    "alerta-stock-bajo",
    "respuestas-ia-mensajes",
    "respuestas-ia-instagram",
    "respuestas-ia-messenger",
    "saludo-cumpleanos",
    "pedido-resena",
    "recordatorio-turnos",
    "clientes-inactivos",
    "vencimientos-proveedores",
    "reporte-semanal-ventas",
    "resumen-mensual-mercadopago",
    "aviso-venta-grande",
    "consultas-sin-compra",
    "lista-clientes",
    "reserva-turnos",
    "aviso-problemas",
    "revision-planillas",
    "copia-planillas",
    "conciliacion-mercadopago",
    "pagos-no-completados",
    "control-pagos",
    "devoluciones-mercadopago",
    "suscripciones-mercadopago",
    "recompra",
    "venta-cruzada",
    "presupuestos",
    "referidos",
    "links-pago",
    "pedidos",
    "cambios-devoluciones",
    "ordenes-compra",
    "rentabilidad",
    "reclamos",
    "servicios-periodicos",
    "campanias",
    "etapas-cliente",
    "contenido-redes",
    "respuestas-resenas",
    "programa-puntos",
    "control-gastos",
    "pagos-proveedores",
    "vencimientos-documentos",
    "tareas-equipo",
    "equipo",
    "indicadores",
    "precios-dolar",
    "preguntas-mercadolibre",
    "ventas-mercadolibre",
    "publicar-instagram",
    "publicar-facebook",
  ] as readonly SlugAutomatizacion[],
  /** La conexión con Google es real (OAuth) y no simulada (etapa 3). */
  googleReal: true,
  /** La conexión con Mercado Pago es real (OAuth) y no simulada (etapa 5). */
  mercadoPagoReal: true,
  /** La conexión con Instagram es real (OAuth) y no simulada (etapa 5). */
  instagramReal: true,
  /** La conexión con Facebook (Messenger) es real (OAuth): sin la app de Meta, el botón avisa que no está disponible. */
  messengerReal: true,
  /** El link del formulario web recibe datos (app/api/formularios). */
  formularioWeb: true,
} as const;

/** Si esta automatización ya se ejecuta de verdad. */
export function seEjecuta(tipo: SlugAutomatizacion) {
  return capacidades.motor.includes(tipo);
}

/**
 * Las que arrancan con algo que llega (un formulario, un mensaje, una reserva): no tienen el
 * webhook «Ejecutar ahora» de las demás, así que no se pueden probar desde Activas.
 */
const conEvento: readonly SlugAutomatizacion[] = [
  "seguimiento-clientes",
  "respuestas-ia-mensajes",
  "respuestas-ia-instagram",
  "respuestas-ia-messenger",
  "reserva-turnos",
];

/** Si se puede disparar ya mismo con el botón «Probar ahora» de Activas. */
export function sePuedeProbarAhora(tipo: SlugAutomatizacion) {
  return seEjecuta(tipo) && !conEvento.includes(tipo);
}
