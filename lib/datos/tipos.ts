/*
  Tipos compartidos por toda la app. La implementación de datos (demo en
  localStorage en la etapa 1, Supabase desde la etapa 2) respeta esta forma.
*/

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
  | "control-pagos";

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
  origen: "formulario" | "whatsapp" | "instagram";
  creadoEl: string;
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
  conectadaEl: string | null;
}

export interface ConexionInstagram {
  conectada: boolean;
  /** El @usuario de la cuenta conectada. */
  cuenta: string | null;
  conectadaEl: string | null;
}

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
  google: ConexionGoogle;
  mercadoPago: ConexionMercadoPago;
  whatsapp: ConexionWhatsApp;
  instagram: ConexionInstagram;
  /** Automatizaciones de "Próximamente" en las que la empresa pidió aviso. */
  avisos: SlugProximamente[];
}

export type Resultado = { ok: true } | { ok: false; error: string };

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
  crearEmpresa(datos: Omit<Empresa, "id">): Promise<Resultado>;
  activar(
    tipo: SlugAutomatizacion,
    config: ConfigAutomatizacion,
  ): Promise<Resultado & { id?: string }>;
  actualizarConfig(id: string, config: ConfigAutomatizacion): Promise<Resultado>;
  pausar(id: string): Promise<Resultado>;
  reanudar(id: string): Promise<Resultado>;
  /** La ejecuta ya mismo, con su configuración, y espera a que termine. */
  probarAhora(id: string): Promise<Resultado & { prueba?: ResultadoPrueba }>;
  conectarGoogle(): Promise<Resultado>;
  desconectarGoogle(): Promise<Resultado>;
  /** Solo en la demo: la conexión real pasa por /api/mercadopago/conectar. */
  conectarMercadoPago(): Promise<Resultado>;
  desconectarMercadoPago(): Promise<Resultado>;
  conectarWhatsApp(datos: DatosWhatsApp): Promise<Resultado>;
  desconectarWhatsApp(): Promise<Resultado>;
  /** Solo en la demo: la conexión real pasa por /api/instagram/conectar. */
  conectarInstagram(): Promise<Resultado>;
  desconectarInstagram(): Promise<Resultado>;
  avisarme(slug: SlugProximamente): Promise<Resultado>;
}
