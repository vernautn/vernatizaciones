/*
  Tipos compartidos por toda la app. La implementación de datos (demo en
  localStorage en la etapa 1, Supabase desde la etapa 2) respeta esta forma.
*/

import type { IndicadoresGuardados } from "@/lib/indicadores/tipos";
import type { CanalMensaje, MensajeBandeja } from "@/lib/mensajes/bandeja";

export type { CanalMensaje, Conversacion, MensajeBandeja } from "@/lib/mensajes/bandeja";

export type Rubro = "comercio" | "servicios" | "gastronomia" | "industria" | "otro";

export type HerramientaEmpresa =
  | "gmail"
  | "sheets"
  | "whatsapp"
  | "mercadopago"
  | "otra";

export type SlugAutomatizacion =
  | "seguimiento-clientes"
  | "facturas-a-planilla"
  | "recordatorio-cobros"
  | "resumen-diario"
  | "pago-mercadopago-venta"
  | "alerta-stock-bajo"
  | "respuestas-ia-mensajes"
  | "respuestas-ia-instagram"
  | "respuestas-ia-messenger"
  | "saludo-cumpleanos"
  | "pedido-resena"
  | "recordatorio-turnos"
  | "clientes-inactivos"
  | "vencimientos-proveedores"
  | "reporte-semanal-ventas"
  | "resumen-mensual-mercadopago"
  | "aviso-venta-grande"
  | "consultas-sin-compra"
  | "lista-clientes"
  | "reserva-turnos"
  | "aviso-problemas"
  | "revision-planillas"
  | "copia-planillas"
  | "conciliacion-mercadopago"
  | "pagos-no-completados"
  | "control-pagos"
  | "devoluciones-mercadopago"
  | "suscripciones-mercadopago"
  | "recompra"
  | "venta-cruzada"
  | "presupuestos"
  | "referidos"
  | "links-pago"
  | "pedidos"
  | "cambios-devoluciones"
  | "ordenes-compra"
  | "rentabilidad"
  | "reclamos"
  | "servicios-periodicos"
  | "campanias"
  | "etapas-cliente"
  | "contenido-redes"
  | "respuestas-resenas"
  | "programa-puntos"
  | "control-gastos"
  | "pagos-proveedores"
  | "vencimientos-documentos"
  | "tareas-equipo"
  | "equipo"
  | "indicadores"
  | "precios-dolar"
  | "preguntas-mercadolibre"
  | "ventas-mercadolibre"
  | "publicar-instagram"
  | "publicar-facebook";

/**
 * Las de «Próximamente»: se muestran en el catálogo, pero todavía no se pueden
 * activar. Hoy no hay ninguna (la última, «Reserva de turnos», ya funciona).
 */
export type SlugProximamente = never;

export type ValorConfig = string | number;
export type ConfigAutomatizacion = Record<string, ValorConfig>;

export interface Usuario {
  id: string;
  email: string;
}

export interface Empresa {
  id: string;
  nombre: string;
  rubro: Rubro;
  herramientas: HerramientaEmpresa[];
}

export type EstadoAutomatizacion = "activa" | "pausada" | "error";

export interface AutomatizacionActiva {
  id: string;
  tipo: SlugAutomatizacion;
  config: ConfigAutomatizacion;
  estado: EstadoAutomatizacion;
  creadaEl: string;
  actualizadaEl: string;
  ultimaEjecucionEl: string | null;
  /** Cuándo corrió por última vez en n8n, aunque no haya anotado nada (lo sabe el mantenimiento). */
  ultimaVueltaEl: string | null;
  /** Si esa vuelta terminó sin fallar (null: no se sabe). */
  ultimaVueltaOk: boolean | null;
  /** Si falló por un problema pasajero: cuándo la volvemos a correr sola. */
  reintentoEl: string | null;
  /** Id del workflow en n8n (desde la etapa 3). */
  n8nWorkflowId: string | null;
  /** Token público del formulario (solo Seguimiento de clientes). */
  tokenFormulario: string | null;
}

export type ResultadoEjecucion = "ok" | "error";

/** Cuántas ejecuciones trae como mucho el filtro por fecha del Historial. */
export const TOPE_HISTORIAL = 500;

export interface Ejecucion {
  id: string;
  automatizacionId: string;
  tipo: SlugAutomatizacion;
  fecha: string;
  resultado: ResultadoEjecucion;
  detalle: string;
}

/** Algo que llegó cuando el motor no respondía y espera que vuelva (lib/n8n/mantenimiento.ts). */
export interface EventoPendiente {
  id: string;
  automatizacionId: string;
  origen: "formulario" | "whatsapp" | "instagram" | "messenger";
  creadoEl: string;
}

/** Un pago de Mercado Pago visto para devolverlo («Devoluciones de Mercado Pago»). */
export interface PagoDevolvible {
  id: string;
  estado: string;
  monto: number;
  devuelto: number;
  /** Lo que todavía se puede devolver. */
  devolvible: number;
  cliente: string;
  mail: string;
  fecha: string;
  medio: string;
  descripcion: string;
}

/** Un pedido de devolución: alguien lo pide y alguien lo aprueba antes de que se haga. */
export interface Devolucion {
  id: string;
  pagoId: string;
  monto: number;
  montoPago: number;
  cliente: string;
  motivo: string;
  estado: "pendiente" | "en_curso" | "hecha" | "rechazada" | "error";
  pedidaPor: string | null;
  pedidaEl: string;
  resueltaPor: string | null;
  resueltaEl: string | null;
  resultado: string | null;
}

/** Una copia de «Copia de seguridad de tus planillas». */
export interface CopiaDePlanilla {
  automatizacionId: string;
  planillaId: string;
  copiaId: string;
  titulo: string;
  celdas: number;
  /** Si la última copia coincidió con la original al volver a leerla. */
  verificada: boolean;
  copiadaEl: string;
}

/** Un cambio en la cuenta (Historial → «Cambios en tu cuenta»). */
export interface Actividad {
  id: string;
  fecha: string;
  /** Mail de quien lo hizo; null si lo hizo el sistema solo. */
  quien: string | null;
  accion: string;
  detalle: string;
}

export interface ConexionGoogle {
  conectada: boolean;
  email: string | null;
  conectadaEl: string | null;
  /** Permisos (scopes) de Google que dio la empresa. Ver lib/google/permisos.ts. */
  permisos: string[];
  /** Desde cuándo Google dejó de darnos permiso (hay que volver a conectarla). null si anda. */
  vencidaEl: string | null;
}

/** La cuenta de vendedor de Mercado Libre: «cuenta» es el apodo. */
export type ConexionMercadoLibre = ConexionMercadoPago;

export interface ConexionMercadoPago {
  conectada: boolean;
  /** Mail o nombre de usuario de la cuenta de Mercado Pago. */
  cuenta: string | null;
  conectadaEl: string | null;
  /** Desde cuándo Mercado Pago dejó de darnos permiso (hay que volver a conectarla). null si anda. */
  vencidaEl: string | null;
}

export interface ConexionWhatsApp {
  conectada: boolean;
  /** El número de WhatsApp conectado, para mostrar. */
  numero: string | null;
  /** El identificador del número en Meta (no es secreto): precarga «Cambiar datos». */
  numeroId: string | null;
  conectadaEl: string | null;
  /** Desde cuándo Meta rechaza el token (hay que cargar uno nuevo). null si anda. */
  vencidaEl: string | null;
}

export interface ConexionInstagram {
  conectada: boolean;
  /** El @usuario de la cuenta conectada. */
  cuenta: string | null;
  conectadaEl: string | null;
  /** Desde cuándo Meta dejó de darnos permiso (hay que volver a conectarla). null si anda. */
  vencidaEl: string | null;
}

/** La página de Facebook conectada (Messenger): «cuenta» es el nombre de la página. */
export type ConexionMessenger = ConexionInstagram;

/** Lo que se pega al conectar WhatsApp (de Meta for Developers → WhatsApp → Configuración de la API). */
export interface DatosWhatsApp {
  numeroId: string;
  token: string;
}

export interface EstadoApp {
  /** false mientras se leen los datos (por ejemplo, en el render del servidor). */
  cargado: boolean;
  /** Indica que los datos son simulados (etapa 1). */
  modoDemo: boolean;
  usuario: Usuario | null;
  empresa: Empresa | null;
  activas: AutomatizacionActiva[];
  ejecuciones: Ejecucion[];
  /** Los últimos cambios en la cuenta, del más nuevo al más viejo. */
  actividad: Actividad[];
  /** Lo que espera que el motor vuelva a responder. */
  pendientes: EventoPendiente[];
  copias: CopiaDePlanilla[];
  /** Los pedidos de devolución, del más nuevo al más viejo. */
  devoluciones: Devolucion[];
  /** Los mensajes de WhatsApp, Instagram y Messenger de los últimos 30 días (bandeja de mensajes). */
  mensajes: MensajeBandeja[];
  /** Los últimos números que calculó «Indicadores del negocio» (null si todavía no hay). */
  indicadores: IndicadoresGuardados | null;
  google: ConexionGoogle;
  mercadoPago: ConexionMercadoPago;
  mercadoLibre: ConexionMercadoLibre;
  whatsapp: ConexionWhatsApp;
  instagram: ConexionInstagram;
  messenger: ConexionMessenger;
  /** Los pedidos de automatizaciones de la empresa, del más nuevo al más viejo. */
  pedidosAutomatizacion: PedidoAutomatizacion[];
  /** Automatizaciones de "Próximamente" en las que la empresa pidió aviso. */
  avisos: SlugProximamente[];
}

export type Resultado = { ok: true } | { ok: false; error: string };

/** Lo que una empresa pidió que agreguemos al catálogo (y cómo va). */
export interface PedidoAutomatizacion {
  id: string;
  texto: string;
  origen: "manual" | "asistente";
  estado: "recibido" | "en_estudio" | "planificada" | "hecha" | "descartada";
  /** Lo que le contestó el equipo de vernatizaciones. */
  respuesta: string | null;
  /** La automatización del catálogo que lo resuelve, si ya está. */
  automatizacion: string | null;
  creadoEl: string;
}

/** Lo que propone el asistente «Contanos qué querés automatizar». */
export interface RecomendacionAsistente {
  entendido: string;
  cubre: "si" | "parcial" | "no";
  falta: string;
  sugerencias: { slug: string; motivo: string }[];
}

/** Cómo terminó «Probar ahora». */
export type ResultadoPrueba =
  /** Lo que quedó anotado en el Historial. */
  | { estado: "ok" | "error"; detalle: string }
  /** Terminó sin nada nuevo para hacer (también queda en el Historial). */
  | { estado: "sinNovedades" }
  /** Sigue trabajando más de lo que la pantalla espera: el resultado va a aparecer en el Historial. */
  | { estado: "sigue" };

export interface Acciones {
  ingresar(email: string, contrasena: string): Promise<Resultado>;
  /** Si la cuenta necesita confirmar el mail, vuelve requiereConfirmacion. */
  registrarse(
    email: string,
    contrasena: string,
  ): Promise<Resultado & { requiereConfirmacion?: boolean }>;
  salir(): Promise<void>;
  /** Manda el link para elegir una contraseña nueva (no dice si la cuenta existe). */
  recuperarContrasena(email: string): Promise<Resultado>;
  /** Cambia la contraseña de la sesión actual (se entra con el link del mail). */
  cambiarContrasena(nueva: string): Promise<Resultado>;
  crearEmpresa(datos: Omit<Empresa, "id">): Promise<Resultado>;
  activar(
    tipo: SlugAutomatizacion,
    config: ConfigAutomatizacion,
  ): Promise<Resultado & { id?: string }>;
  actualizarConfig(id: string, config: ConfigAutomatizacion): Promise<Resultado>;
  pausar(id: string): Promise<Resultado>;
  reanudar(id: string): Promise<Resultado>;
  /**
   * Ejecuciones entre dos instantes (ISO, cualquiera puede faltar), las más nuevas
   * primero, hasta TOPE_HISTORIAL. null si no se pudieron leer. El estado trae solo
   * las últimas 200: el filtro por fecha del Historial usa esto.
   */
  historialEntre(desde: string | null, hasta: string | null): Promise<Ejecucion[] | null>;
  /** La saca de Activas y de n8n; su Historial queda. */
  eliminar(id: string): Promise<Resultado>;
  /** La ejecuta ya mismo, con su configuración, y espera a que termine. */
  probarAhora(id: string): Promise<Resultado & { prueba?: ResultadoPrueba }>;
  conectarGoogle(): Promise<Resultado>;
  desconectarGoogle(): Promise<Resultado>;
  /** Solo en la demo: la conexión real pasa por /api/mercadopago/conectar. */
  conectarMercadoPago(): Promise<Resultado>;
  desconectarMercadoPago(): Promise<Resultado>;
  /** Solo en la demo: la conexión real pasa por /api/mercadolibre/conectar. */
  conectarMercadoLibre(): Promise<Resultado>;
  desconectarMercadoLibre(): Promise<Resultado>;
  conectarWhatsApp(datos: DatosWhatsApp): Promise<Resultado>;
  desconectarWhatsApp(): Promise<Resultado>;
  /** Solo en la demo: la conexión real pasa por /api/instagram/conectar. */
  conectarInstagram(): Promise<Resultado>;
  desconectarInstagram(): Promise<Resultado>;
  /** Solo en la demo: la conexión real pasa por /api/messenger/conectar. */
  conectarMessenger(): Promise<Resultado>;
  desconectarMessenger(): Promise<Resultado>;
  avisarme(slug: SlugProximamente): Promise<Resultado>;
  /** El asistente: qué automatizaciones del catálogo sirven para lo que escribió (no guarda nada). */
  recomendarAutomatizaciones(texto: string): Promise<Resultado & { recomendacion?: RecomendacionAsistente }>;
  /** Manda un pedido de automatización al equipo. */
  pedirAutomatizacion(texto: string, origen: "manual" | "asistente"): Promise<Resultado>;
  /** Busca un pago de Mercado Pago para devolverlo (no cambia nada). */
  verPagoParaDevolver(numero: string): Promise<Resultado & { pago?: PagoDevolvible }>;
  /** Deja pedida una devolución: todavía no se hace, falta que alguien la apruebe. */
  pedirDevolucion(datos: { pagoId: string; monto: number; motivo: string }): Promise<Resultado>;
  /** Aprueba un pedido y le pide a Mercado Pago que devuelva la plata. */
  aprobarDevolucion(id: string): Promise<Resultado>;
  rechazarDevolucion(id: string): Promise<Resultado>;
  /** Marca como atendida una conversación de la bandeja de mensajes (alguien de la empresa ya le respondió). */
  marcarConversacionAtendida(canal: CanalMensaje, contacto: string): Promise<Resultado>;
}
