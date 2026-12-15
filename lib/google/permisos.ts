import type { SlugAutomatizacion } from "@/lib/datos/tipos";

/*
  Permisos (scopes) de Google. Al conectar la cuenta se piden los básicos, los
  que usan todas las automatizaciones. Las que necesitan más (por ejemplo,
  leer mails) los piden recién al activarse, así una empresa que no las usa
  nunca ve esos permisos. Google suma los nuevos a los que ya había dado.

  Planillas y Drive van con drive.file (no es ni sensible): la app solo puede
  abrir las planillas que la empresa elige con el selector de Google Drive
  (lib/google/planillas-elegidas.ts) y los archivos que crea ella (la copia de
  seguridad, las carpetas de facturas). Así lo pidió Google en la verificación
  (2026-12-12). Leer mails es «restringido»: para clientes reales exige una
  auditoría de seguridad paga.
*/

export const ALCANCES = {
  // Ya no se piden: las empresas que conectaron Google antes los siguen teniendo
  // (planillas-elegidas.ts los reconoce como permiso sobre todas las planillas).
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
export const PERMISOS_BASE: Alcance[] = [ALCANCES.archivosDeLaApp, ALCANCES.enviarMails];

/** Los que agrega cada automatización (se piden al activarla). */
const PERMISOS_EXTRA: Partial<Record<SlugAutomatizacion, Alcance[]>> = {
  // Lee los mails de los proveedores y guarda los PDF en carpetas que crea en Drive
  // (drive.file ya es básico; queda por las empresas que conectaron antes).
  "facturas-a-planilla": [ALCANCES.leerMails, ALCANCES.archivosDeLaApp],
  // Mira qué horarios están ocupados en el Google Calendar y agenda cada turno.
  "reserva-turnos": [ALCANCES.calendario],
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
  [ALCANCES.archivosDeLaApp]: "abrir solo las planillas que elijas y guardar los archivos que creamos en tu Drive",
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
