import type {
  HerramientaEmpresa,
  Rubro,
  SlugAutomatizacion,
  SlugProximamente,
} from "@/lib/datos/tipos";

/**
 * Las nueve áreas del catálogo (etapa 6b). Los ids viejos se conservan: «gestion»
 * es Dirección y análisis, «stock» es Pedidos, logística y stock.
 */
export type Area =
  | "ventas"
  | "finanzas"
  | "administracion"
  | "stock"
  | "atencion"
  | "marketing"
  | "gestion"
  | "personal"
  | "seguridad";

/** Herramientas que se muestran como chips en las tarjetas. */
export type Herramienta =
  | "formulario"
  | "gmail"
  | "sheets"
  | "drive"
  | "calendar"
  | "ia"
  | "whatsapp"
  | "instagram"
  | "messenger"
  | "facebook"
  | "mercadopago"
  | "mercadolibre";

/** Nombre del ícono (se resuelve en components/catalogo/iconos.tsx). */
export type NombreIcono =
  | "usuario-nuevo"
  | "factura"
  | "campana"
  | "grafico"
  | "mensaje"
  | "billetera"
  | "stock"
  | "regalo"
  | "estrella"
  | "calendario"
  | "usuario-ausente"
  | "vencimiento"
  | "reporte"
  | "resumen"
  | "venta-grande"
  | "seguimiento"
  | "lista-clientes"
  | "escudo"
  | "planilla-revisada"
  | "copia"
  | "balanza"
  | "pago-pendiente"
  | "alerta-pago"
  | "devolucion"
  | "suscripcion"
  | "recompra"
  | "venta-cruzada"
  | "presupuesto"
  | "referidos"
  | "link-pago"
  | "pedidos"
  | "cambio"
  | "orden-compra"
  | "rentabilidad"
  | "reclamo"
  | "periodico"
  | "campania"
  | "etapas"
  | "contenido"
  | "resena-respuesta"
  | "puntos"
  | "lupa-gastos"
  | "pagos-proveedores"
  | "documentos"
  | "tareas-equipo"
  | "equipo"
  | "indicadores"
  | "dolar"
  | "pregunta"
  | "ventas-ml"
  | "publicar";

export type TipoCampo =
  | "texto"
  | "textoLargo"
  | "email"
  | "emails"
  | "planilla"
  | "carpeta"
  | "hora"
  | "numero"
  | "opcion";

export interface PlanillaModelo {
  /** Archivo dentro de /public/planillas-modelo */
  archivo: string;
  columnas: string[];
}

export interface CampoConfig {
  id: string;
  tipo: TipoCampo;
  etiqueta: string;
  ayuda?: string;
  placeholder?: string;
  requerido: boolean;
  porDefecto?: string | number;
  min?: number;
  max?: number;
  /** Para «opcion»: las opciones de la lista (la de valor "" es «no»). */
  opciones?: { valor: string; etiqueta: string }[];
  /** Para textos con variables, por ejemplo {nombre}. */
  variables?: string[];
  modelo?: PlanillaModelo;
}

export interface DatoEjemplo {
  etiqueta: string;
  valor: string;
}

export interface PasoSimulado {
  titulo: string;
  resultado: string;
}

interface BaseCatalogo {
  area: Area;
  icono: NombreIcono;
  titulo: string;
  beneficio: string;
  cuando: string;
  entonces: string[];
  herramientas: Herramienta[];
  /** Rubros para los que se recomienda primero. */
  rubros: Rubro[];
  /** Herramientas del onboarding que la hacen más relevante. */
  usaHerramientas: HerramientaEmpresa[];
}

/** Cada cuánto corre sola una automatización (tiene que coincidir con su plantilla). */
export type Frecuencia = "minutos" | "hora" | "dia" | "semana" | "mes";

export interface AutomatizacionCatalogo extends BaseCatalogo {
  slug: SlugAutomatizacion;
  /**
   * Cada cuánto corre sola: el monitor la usa para avisar si está atrasada y
   * los reintentos automáticos, para saber si conviene volver a correrla. Sin
   * valor: corre cuando llega algo (un formulario, un mensaje, una reserva).
   */
  frecuencia?: Frecuencia;
  requiereGoogle: boolean;
  /** Necesita la cuenta de Mercado Pago de la empresa conectada. */
  requiereMercadoPago?: boolean;
  /** Necesita la cuenta de vendedor de Mercado Libre de la empresa conectada. */
  requiereMercadoLibre?: boolean;
  /** Necesita el WhatsApp de la empresa conectado. */
  requiereWhatsApp?: boolean;
  /** Necesita la cuenta de Instagram de la empresa conectada. */
  requiereInstagram?: boolean;
  /** Necesita la página de Facebook de la empresa conectada (Messenger). */
  requiereMessenger?: boolean;
  campos: CampoConfig[];
  /** Al menos uno de estos campos tiene que estar completo. */
  alMenosUno?: { campos: string[]; mensaje: string };
  /** Archivo de la plantilla de n8n (etapa 3). */
  plantillaN8n: string;
  prueba: {
    evento: { titulo: string; descripcion: string; datos: DatoEjemplo[] };
    pasos: PasoSimulado[];
  };
  /** Detalle de ejemplo para el historial en modo demo. */
  detalleDemo: string;
}

export interface ProximamenteCatalogo extends BaseCatalogo {
  slug: SlugProximamente;
}
