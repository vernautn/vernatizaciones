/*
  Implementación de datos desde la etapa 2: Supabase.
  - Lecturas: desde el navegador con la sesión del usuario (RLS: cada empresa
    ve solo lo suyo).
  - Cambios sensibles: acciones del servidor (./acciones-servidor).
  Respeta la misma interfaz que la demo (./tipos), así las pantallas no cambian.
*/

import { useSyncExternalStore } from "react";
import { separarPermisos } from "@/lib/google/permisos";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import * as asistente from "./acciones-asistente";
import * as devoluciones from "./acciones-devoluciones";
import * as servidor from "./acciones-servidor";
import { capacidades } from "./capacidades";
import type {
  Acciones,
  AutomatizacionActiva,
  ConexionGoogle,
  ConexionInstagram,
  ConexionMessenger,
  ConexionMercadoLibre,
  ConexionMercadoPago,
  ConexionWhatsApp,
  ConfigAutomatizacion,
  Devolucion,
  Ejecucion,
  Empresa,
  EstadoApp,
  EventoPendiente,
  MensajeBandeja,
  HerramientaEmpresa,
  Resultado,
  Rubro,
  SlugAutomatizacion,
  SlugProximamente,
  PedidoAutomatizacion,
} from "./tipos";
import { TOPE_HISTORIAL } from "./tipos";
import type { Indicadores, IndicadoresGuardados } from "@/lib/indicadores/tipos";

/** El último cálculo de «Indicadores del negocio», si tiene la forma que conoce esta versión de la pantalla. */
function indicadoresDe(fila: { automatizacion_id: string; datos: unknown; creado_el: string } | undefined): IndicadoresGuardados | null {
  const datos = fila?.datos as Indicadores | undefined;
  if (!fila || !datos || datos.version !== 1 || !datos.mes || !Array.isArray(datos.porMes)) return null;
  return { automatizacionId: fila.automatizacion_id, calculadosEl: fila.creado_el, datos };
}

const googleDesconectado: ConexionGoogle = {
  conectada: false,
  email: null,
  conectadaEl: null,
  permisos: [],
  vencidaEl: null,
};

const mercadoLibreDesconectado: ConexionMercadoLibre = { conectada: false, cuenta: null, conectadaEl: null, vencidaEl: null };
const mercadoPagoDesconectado: ConexionMercadoPago = {
  conectada: false,
  cuenta: null,
  conectadaEl: null,
  vencidaEl: null,
};
const whatsappDesconectado: ConexionWhatsApp = { conectada: false, numero: null, numeroId: null, conectadaEl: null, vencidaEl: null };
const instagramDesconectado: ConexionInstagram = { conectada: false, cuenta: null, conectadaEl: null, vencidaEl: null };
const messengerDesconectado: ConexionMessenger = { conectada: false, cuenta: null, conectadaEl: null, vencidaEl: null };

const estadoVacio: EstadoApp = {
  cargado: false,
  modoDemo: false,
  usuario: null,
  empresa: null,
  activas: [],
  ejecuciones: [],
  actividad: [],
  pendientes: [],
  copias: [],
  devoluciones: [],
  mensajes: [],
  indicadores: null,
  google: googleDesconectado,
  mercadoPago: mercadoPagoDesconectado,
  mercadoLibre: mercadoLibreDesconectado,
  whatsapp: whatsappDesconectado,
  instagram: instagramDesconectado,
  messenger: messengerDesconectado,
  pedidosAutomatizacion: [],
  avisos: [],
};

let snapshot = estadoVacio;
let iniciado = false;
let version = 0;
const oyentes = new Set<() => void>();

function publicar(nuevo: EstadoApp) {
  snapshot = nuevo;
  oyentes.forEach((o) => o());
}

function iniciar() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;
  supabaseNavegador().auth.onAuthStateChange((evento) => {
    if (evento === "TOKEN_REFRESHED") return;
    // No se llama a Supabase dentro del callback (puede trabarse): se difiere.
    window.setTimeout(() => void recargar(), 0);
  });

  // Las ejecuciones llegan desde n8n: refrescamos al volver a la pestaña y
  // cada tanto mientras está a la vista.
  window.addEventListener("focus", refrescarSiHaySesion);
  window.setInterval(() => {
    if (document.visibilityState === "visible") refrescarSiHaySesion();
  }, REFRESCO_MS);
}

const REFRESCO_MS = 30_000;

function refrescarSiHaySesion() {
  if (snapshot.empresa) void recargar();
}

const COLUMNAS_EJECUCION = "id, automatizacion_id, fecha, resultado, detalle, automatizaciones_activas(tipo)";

function aEjecucion(e: {
  id: string;
  automatizacion_id: string;
  fecha: string;
  resultado: string;
  detalle: string;
  automatizaciones_activas: { tipo: string } | null;
}): Ejecucion {
  return {
    id: e.id,
    automatizacionId: e.automatizacion_id,
    tipo: (e.automatizaciones_activas?.tipo ?? "resumen-diario") as SlugAutomatizacion,
    fecha: e.fecha,
    resultado: e.resultado as Ejecucion["resultado"],
    detalle: e.detalle,
  };
}

/** Vuelve a leer todo lo de la empresa del usuario. */
async function recargar() {
  const mia = ++version;
  const supabase = supabaseNavegador();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;

  if (!user) {
    if (mia === version) publicar({ ...estadoVacio, cargado: true });
    return;
  }
  const usuario = { id: user.id, email: user.email ?? "" };

  const { data: perfil, error: errorPerfil } = await supabase
    .from("perfiles")
    .select("empresa_id, empresas(id, nombre, rubro, herramientas)")
    .eq("id", user.id)
    .maybeSingle();
  if (errorPerfil) console.error("perfil", errorPerfil);

  const filaEmpresa = perfil?.empresas;
  if (!perfil || !filaEmpresa) {
    if (mia === version) publicar({ ...estadoVacio, cargado: true, usuario });
    return;
  }
  const empresa: Empresa = {
    id: filaEmpresa.id,
    nombre: filaEmpresa.nombre,
    rubro: filaEmpresa.rubro as Rubro,
    herramientas: filaEmpresa.herramientas as HerramientaEmpresa[],
  };

  const [activas, ejecuciones, conexiones, avisos, actividad, pendientes, copias, pedidos, mensajes, indicadores, pedidosAuto] = await Promise.all([
    supabase
      .from("automatizaciones_activas")
      .select("*")
      .neq("estado", "eliminada")
      .order("creada_el", { ascending: true }),
    supabase
      .from("ejecuciones")
      .select(COLUMNAS_EJECUCION)
      .order("fecha", { ascending: false })
      .limit(200),
    supabase
      .from("conexiones")
      .select(
        "proveedor, conectada, email, cuenta_id, conectada_el, permisos, n8n_credencial, n8n_credencial_sheets, n8n_credencial_gmail, vencida_el",
      ),
    supabase.from("avisos").select("slug"),
    supabase
      .from("actividad")
      .select("id, fecha, usuario_email, accion, detalle")
      .order("fecha", { ascending: false })
      .limit(100),
    supabase
      .from("eventos_pendientes")
      .select("id, automatizacion_id, origen, creado_el")
      .eq("estado", "pendiente")
      .order("creado_el", { ascending: true })
      .limit(200),
    supabase
      .from("copias_planillas")
      .select("automatizacion_id, planilla_id, copia_id, titulo, celdas, verificada, copiada_el")
      .order("titulo", { ascending: true }),
    supabase
      .from("devoluciones")
      .select("id, pago_id, monto, monto_pago, cliente, motivo, estado, pedida_por, pedida_el, resuelta_por, resuelta_el, resultado")
      .order("pedida_el", { ascending: false })
      .limit(50),
    // La bandeja de mensajes: los últimos 30 días (los más nuevos, si son muchos).
    supabase
      .from("mensajes")
      .select("id, canal, contacto, nombre, direccion, texto, fecha, categoria, derivar, insatisfecho, motivo, puntaje, atendido_el, no_entregado")
      .gte("fecha", new Date(Date.now() - 30 * 86400_000).toISOString())
      .order("fecha", { ascending: false })
      .limit(1500),
    // Los números del negocio: el último cálculo.
    supabase.from("indicadores").select("automatizacion_id, datos, creado_el").order("fecha", { ascending: false }).limit(1),
    supabase
      .from("pedidos_automatizacion")
      .select("id, texto, origen, estado, respuesta, automatizacion, creado_el")
      .order("creado_el", { ascending: false })
      .limit(50),
  ]);
  for (const r of [activas, ejecuciones, conexiones, avisos, actividad, pendientes, copias, pedidos, mensajes, indicadores, pedidosAuto]) {
    if (r.error) console.error("carga", r.error);
  }
  if (mia !== version) return;
  const google = conexiones.data?.find((c) => c.proveedor === "google");
  const mercadoPago = conexiones.data?.find((c) => c.proveedor === "mercadopago");
  const mercadoLibre = conexiones.data?.find((c) => c.proveedor === "mercadolibre");
  const whatsapp = conexiones.data?.find((c) => c.proveedor === "whatsapp");
  const instagram = conexiones.data?.find((c) => c.proveedor === "instagram");
  const messenger = conexiones.data?.find((c) => c.proveedor === "messenger");

  publicar({
    cargado: true,
    modoDemo: false,
    usuario,
    empresa,
    activas: (activas.data ?? []).map(
      (a): AutomatizacionActiva => ({
        id: a.id,
        tipo: a.tipo as SlugAutomatizacion,
        config: (a.config ?? {}) as ConfigAutomatizacion,
        estado: a.estado as AutomatizacionActiva["estado"],
        creadaEl: a.creada_el,
        actualizadaEl: a.actualizada_el,
        ultimaEjecucionEl: a.ultima_ejecucion_el,
        ultimaVueltaEl: a.ultima_vuelta_el,
        ultimaVueltaOk: a.ultima_vuelta_ok,
        reintentoEl: a.reintento_el,
        n8nWorkflowId: a.n8n_workflow_id,
        tokenFormulario: a.token_formulario,
      }),
    ),
    ejecuciones: (ejecuciones.data ?? []).map(aEjecucion),
    pendientes: (pendientes.data ?? []).map((p) => ({
      id: p.id,
      automatizacionId: p.automatizacion_id,
      origen: p.origen as EventoPendiente["origen"],
      creadoEl: p.creado_el,
    })),
    copias: (copias.data ?? []).map((c) => ({
      automatizacionId: c.automatizacion_id,
      planillaId: c.planilla_id,
      copiaId: c.copia_id,
      titulo: c.titulo,
      celdas: c.celdas,
      verificada: c.verificada,
      copiadaEl: c.copiada_el,
    })),
    devoluciones: (pedidos.data ?? []).map(
      (d): Devolucion => ({
        id: d.id,
        pagoId: d.pago_id,
        monto: Number(d.monto),
        montoPago: Number(d.monto_pago),
        cliente: d.cliente,
        motivo: d.motivo,
        estado: d.estado as Devolucion["estado"],
        pedidaPor: d.pedida_por,
        pedidaEl: d.pedida_el,
        resueltaPor: d.resuelta_por,
        resueltaEl: d.resuelta_el,
        resultado: d.resultado,
      }),
    ),
    indicadores: indicadoresDe(indicadores.data?.[0]),
    mensajes: (mensajes.data ?? []).map(
      (m): MensajeBandeja => ({
        id: m.id,
        canal: m.canal as MensajeBandeja["canal"],
        contacto: m.contacto,
        nombre: m.nombre,
        direccion: m.direccion as MensajeBandeja["direccion"],
        texto: m.texto,
        fecha: m.fecha,
        categoria: m.categoria as MensajeBandeja["categoria"],
        derivar: m.derivar,
        insatisfecho: m.insatisfecho,
        motivo: m.motivo,
        puntaje: m.puntaje,
        atendidoEl: m.atendido_el,
        noEntregado: m.no_entregado,
      }),
    ),
    actividad: (actividad.data ?? []).map((a) => ({
      id: a.id,
      fecha: a.fecha,
      quien: a.usuario_email,
      accion: a.accion,
      detalle: a.detalle,
    })),
    google: google
      ? {
          // Con Google real, una conexión simulada (sin credenciales en n8n) no cuenta.
          conectada:
            google.conectada &&
            (!capacidades.googleReal || Boolean(google.n8n_credencial_sheets && google.n8n_credencial_gmail)),
          email: google.email,
          conectadaEl: google.conectada_el,
          permisos: separarPermisos(google.permisos),
          vencidaEl: google.vencida_el,
        }
      : googleDesconectado,
    mercadoPago: mercadoPago
      ? {
          conectada: mercadoPago.conectada && (!capacidades.mercadoPagoReal || Boolean(mercadoPago.n8n_credencial)),
          cuenta: mercadoPago.email,
          conectadaEl: mercadoPago.conectada_el,
          vencidaEl: mercadoPago.vencida_el,
        }
      : mercadoPagoDesconectado,
    mercadoLibre: mercadoLibre
      ? {
          conectada: mercadoLibre.conectada && Boolean(mercadoLibre.n8n_credencial),
          cuenta: mercadoLibre.email,
          conectadaEl: mercadoLibre.conectada_el,
          vencidaEl: mercadoLibre.vencida_el,
        }
      : mercadoLibreDesconectado,
    whatsapp: whatsapp
      ? {
          conectada: whatsapp.conectada && Boolean(whatsapp.n8n_credencial),
          numero: whatsapp.email,
          numeroId: whatsapp.cuenta_id,
          conectadaEl: whatsapp.conectada_el,
          vencidaEl: whatsapp.vencida_el,
        }
      : whatsappDesconectado,
    instagram: instagram
      ? {
          conectada: instagram.conectada && (!capacidades.instagramReal || Boolean(instagram.n8n_credencial)),
          cuenta: instagram.email,
          conectadaEl: instagram.conectada_el,
          vencidaEl: instagram.vencida_el,
        }
      : instagramDesconectado,
    messenger: messenger
      ? {
          conectada: messenger.conectada && (!capacidades.messengerReal || Boolean(messenger.n8n_credencial)),
          cuenta: messenger.email,
          conectadaEl: messenger.conectada_el,
          vencidaEl: messenger.vencida_el,
        }
      : messengerDesconectado,
    pedidosAutomatizacion: (pedidosAuto.data ?? []).map((p) => ({
      id: p.id,
      texto: p.texto,
      origen: p.origen as PedidoAutomatizacion["origen"],
      estado: p.estado as PedidoAutomatizacion["estado"],
      respuesta: p.respuesta,
      automatizacion: p.automatizacion,
      creadoEl: p.creado_el,
    })),
    avisos: (avisos.data ?? []).map((a) => a.slug as SlugProximamente),
  });
}

function suscribir(oyente: () => void) {
  iniciar();
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function useEstado(): EstadoApp {
  return useSyncExternalStore(suscribir, () => snapshot, () => estadoVacio);
}

// ---------- acciones ----------

const ERROR_RED = "No pudimos conectarnos. Revisá tu conexión a internet y probá de nuevo.";

/** Corre una acción del servidor y, si salió bien, refresca los datos. */
async function yRecargar<T extends Resultado>(accion: () => Promise<T>): Promise<T | Resultado> {
  try {
    const r = await accion();
    if (r.ok) await recargar();
    return r;
  } catch (e) {
    console.error(e);
    return { ok: false, error: ERROR_RED };
  }
}

function mensajeAuth(codigo: string | undefined, porDefecto: string) {
  switch (codigo) {
    case "invalid_credentials":
      return "El mail o la contraseña no son correctos.";
    case "email_not_confirmed":
      return "Todavía no confirmaste tu mail. Buscá el correo que te mandamos (fijate también en no deseado).";
    case "user_already_exists":
    case "email_exists":
      return "Ya hay una cuenta con ese mail. Ingresá con tu contraseña.";
    case "weak_password":
      return "La contraseña es muy fácil de adivinar. Probá con una más larga, con letras y números.";
    case "same_password":
      return "La contraseña nueva tiene que ser distinta de la anterior.";
    case "session_not_found":
    case "session_expired":
      return "El link venció. Pedí uno nuevo desde «¿Olvidaste tu contraseña?».";
    case "email_address_invalid":
      return "Revisá el mail: tiene que ser algo como nombre@empresa.com.";
    case "email_address_not_authorized":
      // El servicio de mail gratis de Supabase solo manda a miembros del equipo.
      return "Por ahora no podemos mandar mails a esa dirección. Probá con otro mail o avisanos.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Hubo demasiados intentos seguidos. Esperá unos minutos y probá de nuevo.";
    default:
      return porDefecto;
  }
}

export const acciones: Acciones = {
  async ingresar(email, contrasena) {
    const { error } = await supabaseNavegador().auth.signInWithPassword({
      email: email.trim(),
      password: contrasena,
    });
    if (error) {
      return { ok: false, error: mensajeAuth(error.code, "No pudimos ingresar. Probá de nuevo.") };
    }
    await recargar();
    return { ok: true };
  },

  async registrarse(email, contrasena) {
    const { data, error } = await supabaseNavegador().auth.signUp({
      email: email.trim(),
      password: contrasena,
      options: { emailRedirectTo: `${window.location.origin}/auth/confirmar` },
    });
    if (error) {
      return {
        ok: false,
        error: mensajeAuth(error.code, "No pudimos crear la cuenta. Probá de nuevo."),
      };
    }
    // Sin sesión: Supabase pide confirmar el mail antes de entrar.
    if (!data.session) return { ok: true, requiereConfirmacion: true };
    await recargar();
    return { ok: true };
  },

  async recuperarContrasena(email) {
    const { error } = await supabaseNavegador().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/confirmar?siguiente=/nueva-contrasena`,
    });
    // Si el mail no tiene cuenta, Supabase no da error: así no se puede averiguar quién está registrado.
    if (error) {
      return { ok: false, error: mensajeAuth(error.code, "No pudimos mandar el mail. Probá de nuevo.") };
    }
    return { ok: true };
  },

  async cambiarContrasena(nueva) {
    const { error } = await supabaseNavegador().auth.updateUser({ password: nueva });
    if (error) {
      return {
        ok: false,
        error: mensajeAuth(error.code, "No pudimos cambiar la contraseña. Probá de nuevo."),
      };
    }
    return { ok: true };
  },

  async salir() {
    await supabaseNavegador().auth.signOut();
    await recargar();
  },

  async crearEmpresa({ nombre, rubro, herramientas }) {
    const { error } = await supabaseNavegador().rpc("crear_empresa", {
      p_nombre: nombre,
      p_rubro: rubro,
      p_herramientas: herramientas,
    });
    if (error) {
      console.error("crear_empresa", error);
      return {
        ok: false,
        error: error.message.includes("ya tiene una empresa")
          ? "Tu usuario ya tiene una empresa creada."
          : "No pudimos crear la empresa. Probá de nuevo.",
      };
    }
    await recargar();
    return { ok: true };
  },

  activar: (tipo, config) => yRecargar(() => servidor.activarAutomatizacion(tipo, config)),
  actualizarConfig: (id, config) =>
    yRecargar(() => servidor.actualizarConfigAutomatizacion(id, config)),
  pausar: (id) => yRecargar(() => servidor.pausarAutomatizacion(id)),
  reanudar: (id) => yRecargar(() => servidor.reanudarAutomatizacion(id)),
  eliminar: (id) => yRecargar(() => servidor.eliminarAutomatizacion(id)),
  async historialEntre(desde, hasta) {
    // Con RLS: cada empresa lee solo sus ejecuciones.
    let consulta = supabaseNavegador()
      .from("ejecuciones")
      .select(COLUMNAS_EJECUCION)
      .order("fecha", { ascending: false })
      .limit(TOPE_HISTORIAL);
    if (desde) consulta = consulta.gte("fecha", desde);
    if (hasta) consulta = consulta.lt("fecha", hasta);
    const { data, error } = await consulta;
    if (error) {
      console.error("historialEntre", error);
      return null;
    }
    return data.map(aEjecucion);
  },

  async probarAhora(id) {
    try {
      const r = await servidor.probarAhora(id);
      if (!r.ok) return r;
      // Pregunta cada 3 segundos, hasta 2 minutos, cómo terminó.
      for (let vuelta = 0; vuelta < 40; vuelta++) {
        await new Promise((listo) => setTimeout(listo, 3000));
        const prueba = await servidor.resultadoPrueba(id, r.desde!);
        if (prueba) {
          await recargar();
          return { ok: true, prueba };
        }
      }
      await recargar();
      return { ok: true, prueba: { estado: "sigue" } };
    } catch (e) {
      console.error(e);
      return { ok: false, error: ERROR_RED };
    }
  },
  conectarGoogle: () => yRecargar(() => servidor.conectarGoogle()),
  desconectarGoogle: () => yRecargar(() => servidor.desconectarGoogle()),
  conectarMercadoPago: () => yRecargar(() => servidor.conectarMercadoPago()),
  desconectarMercadoPago: () => yRecargar(() => servidor.desconectarMercadoPago()),
  conectarMercadoLibre: () => yRecargar(() => servidor.conectarMercadoLibre()),
  desconectarMercadoLibre: () => yRecargar(() => servidor.desconectarMercadoLibre()),
  conectarWhatsApp: (datos) => yRecargar(() => servidor.conectarWhatsApp(datos)),
  desconectarWhatsApp: () => yRecargar(() => servidor.desconectarWhatsApp()),
  conectarInstagram: () => yRecargar(() => servidor.conectarInstagram()),
  async verPagoParaDevolver(numero) {
    try {
      return await devoluciones.verPagoParaDevolver(numero);
    } catch (e) {
      console.error(e);
      return { ok: false, error: ERROR_RED };
    }
  },
  async recomendarAutomatizaciones(texto) {
    try {
      return await asistente.recomendarAutomatizaciones(texto);
    } catch (e) {
      console.error(e);
      return { ok: false, error: ERROR_RED };
    }
  },
  pedirAutomatizacion: (texto, origen) => yRecargar(() => asistente.pedirAutomatizacion(texto, origen)),
  pedirDevolucion: (datos) => yRecargar(() => devoluciones.pedirDevolucion(datos)),
  aprobarDevolucion: (id) => yRecargar(() => devoluciones.aprobarDevolucion(id)),
  rechazarDevolucion: (id) => yRecargar(() => devoluciones.rechazarDevolucion(id)),
  marcarConversacionAtendida: (canal, contacto) => yRecargar(() => servidor.marcarConversacionAtendida(canal, contacto)),
  desconectarInstagram: () => yRecargar(() => servidor.desconectarInstagram()),
  conectarMessenger: () => yRecargar(() => servidor.conectarMessenger()),
  desconectarMessenger: () => yRecargar(() => servidor.desconectarMessenger()),

  async avisarme(slug) {
    const empresaId = snapshot.empresa?.id;
    if (!empresaId) return { ok: false, error: "Tu sesión se cerró. Volvé a ingresar." };
    const { error } = await supabaseNavegador()
      .from("avisos")
      .insert({ empresa_id: empresaId, slug });
    // Si ya lo había pedido, está todo bien.
    if (error && error.code !== "23505") {
      console.error("avisarme", error);
      return { ok: false, error: "No pudimos guardar tu pedido. Probá de nuevo." };
    }
    await recargar();
    return { ok: true };
  },
};
