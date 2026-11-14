import type { SlugAutomatizacion } from "@/lib/datos/tipos";

/*
  Permisos (scopes) de Google. Al conectar la cuenta se piden los básicos, los
  que usan todas las automatizaciones. Las que necesitan más (por ejemplo,
  leer mails) los piden recién al activarse, así una empresa que no las usa
  nunca ve esos permisos. Google suma los nuevos a los que ya había dado.

  Leer mails y ver todo el Drive son permisos «restringidos»: para clientes
  reales exigen una auditoría de seguridad paga. Drive se usa solo con
  drive.file (los archivos que crea la app), que no es ni sensible.
*/

export const ALCANCES = {
  verPlanillas: "https://www.googleapis.com/auth/spreadsheets.readonly",
  editarPlanillas: "https://www.googleapis.com/auth/spreadsheets",
  enviarMails: "https://www.googleapis.com/auth/gmail.send",
  leerMails: "https://www.googleapis.com/auth/gmail.readonly",
  archivosDeLaApp: "https://www.googleapis.com/auth/drive.file",
  // Ver los eventos (para saber qué horarios están ocupados) y crear los turnos. Es «sensible», sin auditoría.
  calendario: "https://www.googleapis.com/auth/calendar.events",
} as const;

export type Alcance = (typeof ALCANCES)[keyof typeof ALCANCES];

/** Los que se piden al conectar Google. */
export const PERMISOS_BASE: Alcance[] = [ALCANCES.verPlanillas, ALCANCES.enviarMails];

/** Los que agrega cada automatización (se piden al activarla). */
const PERMISOS_EXTRA: Partial<Record<SlugAutomatizacion, Alcance[]>> = {
  "facturas-a-planilla": [ALCANCES.leerMails, ALCANCES.editarPlanillas, ALCANCES.archivosDeLaApp],
  // Guarda cada contacto en la planilla de clientes.
  "seguimiento-clientes": [ALCANCES.editarPlanillas],
  // Anota en la planilla cuándo mandó cada recordatorio, para no repetirlo.
  "recordatorio-cobros": [ALCANCES.editarPlanillas],
  // Carga cada pago en la planilla de ventas.
  "pago-mercadopago-venta": [ALCANCES.editarPlanillas],
  // Anotan tareas en la planilla de pendientes (si la configuran).
  "respuestas-ia-mensajes": [ALCANCES.editarPlanillas],
  "respuestas-ia-instagram": [ALCANCES.editarPlanillas],
  "respuestas-ia-messenger": [ALCANCES.editarPlanillas],
  "ventas-mercadolibre": [ALCANCES.editarPlanillas],
  "publicar-instagram": [ALCANCES.editarPlanillas],
  "publicar-facebook": [ALCANCES.editarPlanillas],
  "consultas-sin-compra": [ALCANCES.editarPlanillas],
  // Agrega y actualiza clientes en la lista.
  "lista-clientes": [ALCANCES.editarPlanillas],
  // Anota cada turno en la planilla y en el Google Calendar (y mira qué horarios están ocupados).
  "reserva-turnos": [ALCANCES.editarPlanillas, ALCANCES.calendario],
  // Anota en la planilla de presupuestos su N°, cuándo salió y la respuesta del cliente.
  "presupuestos": [ALCANCES.editarPlanillas],
  // Anota cada link de pago, si se pagó y cuándo.
  "links-pago": [ALCANCES.editarPlanillas],
  // Anota el N°, el último aviso y cuándo cambió cada pedido.
  "pedidos": [ALCANCES.editarPlanillas],
  // Anota el N°, el estado y los avisos de cada pedido de cambio.
  "cambios-devoluciones": [ALCANCES.editarPlanillas],
  "reclamos": [ALCANCES.editarPlanillas],
  "campanias": [ALCANCES.editarPlanillas],
  "contenido-redes": [ALCANCES.editarPlanillas],
  "respuestas-resenas": [ALCANCES.editarPlanillas],
  "programa-puntos": [ALCANCES.editarPlanillas],
  "control-gastos": [ALCANCES.editarPlanillas],
  "pagos-proveedores": [ALCANCES.editarPlanillas],
  "tareas-equipo": [ALCANCES.editarPlanillas],
  "equipo": [ALCANCES.editarPlanillas],
  // Arma los borradores y anota cada orden en la planilla de órdenes.
  "ordenes-compra": [ALCANCES.editarPlanillas],
  // Crea una copia de cada planilla y la actualiza todos los días.
  "copia-planillas": [ALCANCES.editarPlanillas],
};

/** Un permiso más amplio también cubre al más chico. */
const CUBIERTO_POR: Partial<Record<Alcance, Alcance>> = {
  [ALCANCES.verPlanillas]: ALCANCES.editarPlanillas,
};

/** Cómo se lo explicamos a la empresa. */
export const DESCRIPCION: Record<Alcance, string> = {
  [ALCANCES.verPlanillas]: "ver tus planillas",
  [ALCANCES.editarPlanillas]: "cargar datos en las planillas que configures",
  [ALCANCES.enviarMails]: "enviar mails en tu nombre",
  [ALCANCES.leerMails]: "leer los mails de tus proveedores para encontrar las facturas",
  [ALCANCES.archivosDeLaApp]: "guardar los PDF en una carpeta que creamos en tu Drive",
  [ALCANCES.calendario]: "ver qué horarios tenés ocupados en tu Google Calendar y agendar los turnos",
};

/** Todo lo que hay que pedirle a Google para esta automatización (o solo los básicos). */
export function permisosPara(slug?: string | null): Alcance[] {
  const extra = slug ? (PERMISOS_EXTRA[slug as SlugAutomatizacion] ?? []) : [];
  return [...new Set([...PERMISOS_BASE, ...extra])];
}

/** Los permisos de la lista que la empresa todavía no dio. */
export function permisosFaltantes(otorgados: readonly string[], necesarios: readonly Alcance[]) {
  const tiene = new Set(otorgados);
  return necesarios.filter((p) => !tiene.has(p) && !tiene.has(CUBIERTO_POR[p] ?? ("" as Alcance)));
}

/** Los permisos extra que le faltan a la empresa para usar esta automatización. */
export function faltanParaAutomatizacion(otorgados: readonly string[], slug: string) {
  return permisosFaltantes(otorgados, PERMISOS_EXTRA[slug as SlugAutomatizacion] ?? []);
}

export function separarPermisos(texto: string | null | undefined) {
  return (texto ?? "").split(/\s+/).filter(Boolean);
}
