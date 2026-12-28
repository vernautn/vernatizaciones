import type {
  Empresa,
  HerramientaEmpresa,
  Rubro,
  SlugAutomatizacion,
} from "@/lib/datos/tipos";
import { automatizaciones, proximamente } from "./automatizaciones";
import type {
  Area,
  AutomatizacionCatalogo,
  Herramienta,
  ProximamenteCatalogo,
} from "./tipos";

export { automatizaciones, proximamente };
export type * from "./tipos";

/** Las nueve áreas, en el orden en que se muestran. */
export const nombreArea: Record<Area, string> = {
  ventas: "Ventas y CRM",
  finanzas: "Finanzas y pagos",
  administracion: "Administración y proveedores",
  stock: "Pedidos, logística y stock",
  atencion: "Atención al cliente y turnos",
  marketing: "Marketing y adquisición de clientes",
  gestion: "Dirección y análisis del negocio",
  personal: "Personal y organización interna",
  seguridad: "Seguridad y monitoreo",
};

export const ordenAreas = Object.keys(nombreArea) as Area[];

/** Los filtros del catálogo: solo las áreas que ya tienen alguna automatización. */
export const areas: { id: Area | "todas"; nombre: string }[] = [
  { id: "todas", nombre: "Todas" },
  ...ordenAreas
    .filter((id) => [...automatizaciones, ...proximamente].some((a) => a.area === id))
    .map((id) => ({ id, nombre: nombreArea[id] })),
];

export const nombreHerramienta: Record<Herramienta, string> = {
  formulario: "Formulario web",
  gmail: "Gmail",
  sheets: "Google Sheets",
  drive: "Google Drive",
  calendar: "Google Calendar",
  ia: "IA",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  messenger: "Facebook Messenger",
  facebook: "Facebook",
  mercadopago: "Mercado Pago",
  mercadolibre: "Mercado Libre",
};

export const rubros: { id: Rubro; nombre: string; descripcion: string }[] = [
  { id: "comercio", nombre: "Comercio", descripcion: "Locales, tiendas online, mayoristas" },
  { id: "servicios", nombre: "Servicios", descripcion: "Estudios, consultoras, oficios" },
  { id: "gastronomia", nombre: "Gastronomía", descripcion: "Restaurantes, bares, viandas" },
  { id: "industria", nombre: "Industria", descripcion: "Fábricas, talleres, producción" },
  { id: "otro", nombre: "Otro", descripcion: "Cualquier otro tipo de negocio" },
];

export const herramientasEmpresa: { id: HerramientaEmpresa; nombre: string }[] = [
  { id: "gmail", nombre: "Gmail" },
  { id: "sheets", nombre: "Google Sheets" },
  { id: "whatsapp", nombre: "WhatsApp" },
  { id: "mercadopago", nombre: "Mercado Pago" },
  { id: "otra", nombre: "Otra" },
];

export function obtenerAutomatizacion(slug: string): AutomatizacionCatalogo | undefined {
  return automatizaciones.find((a) => a.slug === slug);
}

/**
 * Meta (WhatsApp, Instagram y Facebook) no aprobó la cuenta del negocio y el
 * proyecto sigue sin Meta (decisión del usuario, 2026-12-28). Las automatizaciones
 * que la usan quedan en el catálogo, hechas y probadas, pero no se pueden activar
 * ni reanudar, y Conexiones no deja conectar esas cuentas. Para habilitarlas de
 * nuevo, poner true: no se borró nada.
 */
export const META_HABILITADO = false;

export const MOTIVO_SIN_META =
  "Está hecha y la probamos con Meta, pero queda deshabilitada hasta que Meta apruebe la cuenta del negocio.";

/** Usa WhatsApp, Instagram o Facebook. */
export function usaMeta(auto: Pick<AutomatizacionCatalogo, "requiereWhatsApp" | "requiereInstagram" | "requiereMessenger">) {
  return Boolean(auto.requiereWhatsApp || auto.requiereInstagram || auto.requiereMessenger);
}

/** No se puede activar ni reanudar (hoy: las que usan Meta). */
export function estaDeshabilitada(auto: AutomatizacionCatalogo | undefined) {
  return !META_HABILITADO && Boolean(auto) && usaMeta(auto!);
}

/** Las que se pueden activar. */
export const habilitadas = automatizaciones.filter((a) => !estaDeshabilitada(a));

/**
 * Las que tienen un link público con su token (automatizaciones_activas.token_formulario):
 * el formulario de Seguimiento y la página de reservas.
 */
export function conLinkPublico(slug: string) {
  return slug === "seguimiento-clientes" || slug === "reserva-turnos";
}

export function tituloDe(slug: SlugAutomatizacion) {
  return obtenerAutomatizacion(slug)?.titulo ?? slug;
}

/** Puntaje de recomendación según el rubro y las herramientas de la empresa. */
export function puntaje(
  auto: AutomatizacionCatalogo | ProximamenteCatalogo,
  empresa: Pick<Empresa, "rubro" | "herramientas"> | null,
) {
  if (!empresa) return 0;
  const porHerramientas = auto.usaHerramientas.filter((h) =>
    empresa.herramientas.includes(h),
  ).length;
  const porRubro = auto.rubros.includes(empresa.rubro) ? 1 : 0;
  return porHerramientas * 2 + porRubro;
}

/** Ordena con las recomendadas primero, sin perder el orden original en empates. */
export function ordenarPorRecomendacion<
  T extends AutomatizacionCatalogo | ProximamenteCatalogo,
>(lista: T[], empresa: Pick<Empresa, "rubro" | "herramientas"> | null): T[] {
  return lista
    .map((auto, i) => ({ auto, i, p: puntaje(auto, empresa) }))
    .sort((a, b) => b.p - a.p || a.i - b.i)
    .map((x) => x.auto);
}

/** Recomendada = suma por herramientas que la empresa ya usa. */
export function esRecomendada(
  auto: AutomatizacionCatalogo | ProximamenteCatalogo,
  empresa: Pick<Empresa, "rubro" | "herramientas"> | null,
) {
  return puntaje(auto, empresa) >= 3;
}

export function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export function coincideBusqueda(
  auto: AutomatizacionCatalogo | ProximamenteCatalogo,
  busqueda: string,
) {
  const q = normalizar(busqueda.trim());
  if (!q) return true;
  const texto = normalizar(
    [
      auto.titulo,
      auto.beneficio,
      auto.cuando,
      ...auto.entonces,
      nombreArea[auto.area],
      ...auto.herramientas.map((h) => nombreHerramienta[h]),
    ].join(" "),
  );
  return q.split(/\s+/).every((palabra) => texto.includes(palabra));
}
