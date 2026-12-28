/*
  Implementación de datos de la etapa 1: todo simulado y guardado en el
  localStorage del navegador. No hay backend ni se ejecuta nada de verdad.
  En la etapa 2 se reemplaza por Supabase respetando la misma interfaz
  (ver lib/datos/tipos.ts).
*/

import { useSyncExternalStore } from "react";
import {
  coincideBusqueda,
  conLinkPublico,
  estaDeshabilitada,
  habilitadas,
  MOTIVO_SIN_META,
  obtenerAutomatizacion,
} from "@/lib/catalogo";
import { ALCANCES } from "@/lib/google/permisos";
import type {
  Acciones,
  Actividad,
  AutomatizacionActiva,
  ConexionGoogle,
  ConexionInstagram,
  ConexionMessenger,
  ConexionMercadoLibre,
  ConexionMercadoPago,
  ConexionWhatsApp,
  Ejecucion,
  Empresa,
  EstadoApp,
  SlugProximamente,
  Usuario,
  PedidoAutomatizacion,
} from "./tipos";
import { TOPE_HISTORIAL } from "./tipos";
import { dentroDelRango } from "@/lib/historial/fechas";

const CLAVE = "vernatizaciones-demo-v1";

interface DatosCuenta {
  usuario: Usuario;
  empresa: Empresa | null;
  activas: AutomatizacionActiva[];
  ejecuciones: Ejecucion[];
  /** Las cuentas guardadas antes de la etapa 6b no lo tienen. */
  actividad?: Actividad[];
  google: ConexionGoogle;
  /** Las cuentas guardadas antes de la etapa 5 no lo tienen. */
  mercadoPago?: ConexionMercadoPago;
  mercadoLibre?: ConexionMercadoLibre;
  whatsapp?: ConexionWhatsApp;
  instagram?: ConexionInstagram;
  messenger?: ConexionMessenger;
  avisos: SlugProximamente[];
  pedidosAutomatizacion?: PedidoAutomatizacion[];
}

interface Persistido {
  version: 1;
  sesion: string | null;
  cuentas: Record<string, DatosCuenta>;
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

// En la demo, conectar Google da todos los permisos de una vez.
const todosLosPermisos: string[] = Object.values(ALCANCES);

const estadoServidor: EstadoApp = {
  cargado: false,
  modoDemo: true,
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

let datos: Persistido = { version: 1, sesion: null, cuentas: {} };
let snapshot: EstadoApp = estadoServidor;
let inicializado = false;
const oyentes = new Set<() => void>();

function leer(): Persistido {
  try {
    const crudo = window.localStorage.getItem(CLAVE);
    if (crudo) {
      const parseado = JSON.parse(crudo) as Persistido;
      if (parseado?.version === 1) return parseado;
    }
  } catch {
    // localStorage bloqueado o datos corruptos: arrancamos de cero.
  }
  return { version: 1, sesion: null, cuentas: {} };
}

function calcularSnapshot(): EstadoApp {
  const cuenta = datos.sesion ? datos.cuentas[datos.sesion] : undefined;
  if (!cuenta) return { ...estadoServidor, cargado: true };
  return {
    cargado: true,
    modoDemo: true,
    usuario: cuenta.usuario,
    empresa: cuenta.empresa,
    // Las cuentas guardadas antes del mantenimiento no tienen las últimas vueltas.
    activas: cuenta.activas.map((a) => ({
      ...a,
      ultimaVueltaEl: a.ultimaVueltaEl ?? a.ultimaEjecucionEl,
      ultimaVueltaOk: a.ultimaVueltaOk ?? true,
      reintentoEl: a.reintentoEl ?? null,
    })),
    ejecuciones: cuenta.ejecuciones,
    actividad: cuenta.actividad ?? [],
    // En la demo no hay motor: nunca queda nada esperando, ni hay copias ni devoluciones.
    pendientes: [],
    copias: [],
    devoluciones: [],
    // Sin WhatsApp ni Instagram reales no llegan mensajes.
    mensajes: [],
    // Sin motor no se calculan los números del negocio.
    indicadores: null,
    // Las cuentas guardadas antes de que existieran los permisos no los tienen.
    google: {
      ...cuenta.google,
      permisos: cuenta.google.permisos ?? (cuenta.google.conectada ? todosLosPermisos : []),
    },
    mercadoPago: cuenta.mercadoPago ?? mercadoPagoDesconectado,
    mercadoLibre: cuenta.mercadoLibre ?? mercadoLibreDesconectado,
    whatsapp: cuenta.whatsapp ?? whatsappDesconectado,
    instagram: cuenta.instagram ?? instagramDesconectado,
    messenger: cuenta.messenger ?? messengerDesconectado,
    pedidosAutomatizacion: cuenta.pedidosAutomatizacion ?? [],
    avisos: cuenta.avisos,
  };
}

function inicializar() {
  if (inicializado || typeof window === "undefined") return;
  inicializado = true;
  datos = leer();
  snapshot = calcularSnapshot();
}

function guardar(nuevos: Persistido) {
  datos = nuevos;
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch {
    // Sin almacenamiento: los cambios duran hasta recargar la página.
  }
  snapshot = calcularSnapshot();
  oyentes.forEach((o) => o());
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  // Si se cambia algo en otra pestaña, lo reflejamos acá también.
  const alCambiarStorage = (e: StorageEvent) => {
    if (e.key !== CLAVE) return;
    datos = leer();
    snapshot = calcularSnapshot();
    oyentes.forEach((o) => o());
  };
  window.addEventListener("storage", alCambiarStorage);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener("storage", alCambiarStorage);
  };
}

function obtenerSnapshot() {
  inicializar();
  return snapshot;
}

export function useEstado(): EstadoApp {
  return useSyncExternalStore(suscribir, obtenerSnapshot, () => estadoServidor);
}

// ---------- acciones ----------

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

function id() {
  return crypto.randomUUID();
}

function ahora() {
  return new Date().toISOString();
}

/** Modifica la cuenta con sesión iniciada y guarda. */
function conCuenta(cambio: (c: DatosCuenta) => DatosCuenta | string): string | null {
  inicializar();
  const email = datos.sesion;
  const cuenta = email ? datos.cuentas[email] : undefined;
  if (!email || !cuenta) return "Tu sesión se cerró. Volvé a ingresar.";
  const r = cambio(cuenta);
  if (typeof r === "string") return r;
  guardar({ ...datos, cuentas: { ...datos.cuentas, [email]: r } });
  return null;
}

/** La actividad de la cuenta con un cambio más (como lo anota el servidor en la versión real). */
function conActividad(c: DatosCuenta, accion: string, detalle: string): Actividad[] {
  return [{ id: id(), fecha: ahora(), quien: c.usuario.email, accion, detalle }, ...(c.actividad ?? [])].slice(0, 100);
}

function resultado(error: string | null) {
  return error ? { ok: false as const, error } : { ok: true as const };
}

function normalizarEmail(email: string) {
  return email.trim().toLowerCase();
}

export const acciones: Acciones = {
  async ingresar(email, contrasena) {
    await esperar(500);
    inicializar();
    const clave = normalizarEmail(email);
    if (!clave || !contrasena) return resultado("Completá tu mail y tu contraseña.");
    if (!datos.cuentas[clave]) {
      return resultado(
        "No encontramos una cuenta con ese mail. Si es tu primera vez, creá una cuenta.",
      );
    }
    guardar({ ...datos, sesion: clave });
    return resultado(null);
  },

  async registrarse(email, contrasena) {
    await esperar(600);
    inicializar();
    const clave = normalizarEmail(email);
    if (!clave || !contrasena) return resultado("Completá tu mail y tu contraseña.");
    if (datos.cuentas[clave]) {
      return resultado("Ya hay una cuenta con ese mail. Ingresá con tu contraseña.");
    }
    // En la demo no se guarda la contraseña: cualquier contraseña sirve para volver a entrar.
    const cuenta: DatosCuenta = {
      usuario: { id: id(), email: clave },
      empresa: null,
      activas: [],
      ejecuciones: [],
      google: googleDesconectado,
      avisos: [],
    };
    guardar({ ...datos, sesion: clave, cuentas: { ...datos.cuentas, [clave]: cuenta } });
    return resultado(null);
  },

  async recuperarContrasena(email) {
    await esperar(500);
    return resultado(normalizarEmail(email) ? null : "Escribí tu mail.");
  },

  async cambiarContrasena() {
    // En la demo no se guardan contraseñas.
    await esperar(400);
    return resultado(null);
  },

  async salir() {
    await esperar(200);
    inicializar();
    guardar({ ...datos, sesion: null });
  },

  async crearEmpresa(empresa) {
    await esperar(600);
    return resultado(
      conCuenta((c) => ({ ...c, empresa: { ...empresa, id: c.empresa?.id ?? id() } })),
    );
  },

  async activar(tipo, config) {
    await esperar(900);
    const auto = obtenerAutomatizacion(tipo);
    if (!auto) return resultado("Esa automatización no existe.");
    const nuevaId = id();
    const error = conCuenta((c) => {
      if (estaDeshabilitada(auto)) return MOTIVO_SIN_META;
      if (auto.requiereMercadoPago && !c.mercadoPago?.conectada) {
        return "Primero conectá tu cuenta de Mercado Pago.";
      }
      if (auto.requiereMercadoLibre && !c.mercadoLibre?.conectada) {
        return "Primero conectá tu cuenta de Mercado Libre.";
      }
      if (auto.requiereWhatsApp && !c.whatsapp?.conectada) {
        return "Primero conectá tu WhatsApp.";
      }
      if (auto.requiereInstagram && !c.instagram?.conectada) {
        return "Primero conectá tu cuenta de Instagram.";
      }
      if (auto.requiereMessenger && !c.messenger?.conectada) {
        return "Primero conectá tu página de Facebook.";
      }
      if (auto.requiereGoogle && !c.google.conectada) {
        return "Primero conectá tu cuenta de Google.";
      }
      if (c.activas.some((a) => a.tipo === tipo)) {
        return "Esta automatización ya está activa. Podés editar su configuración desde Activas.";
      }
      const fecha = ahora();
      const activa: AutomatizacionActiva = {
        id: nuevaId,
        tipo,
        config,
        estado: "activa",
        creadaEl: fecha,
        actualizadaEl: fecha,
        ultimaEjecucionEl: fecha,
        ultimaVueltaEl: fecha,
        ultimaVueltaOk: true,
        reintentoEl: null,
        n8nWorkflowId: null,
        tokenFormulario: conLinkPublico(tipo) ? id().replaceAll("-", "") : null,
      };
      // Ejecuciones de ejemplo para que el Historial muestre cómo se ve.
      const ejemplos: Ejecucion[] = [
        {
          id: id(),
          automatizacionId: nuevaId,
          tipo,
          fecha,
          resultado: "ok",
          detalle: auto.detalleDemo,
        },
      ];
      if (tipo === "facturas-a-planilla") {
        ejemplos.push({
          id: id(),
          automatizacionId: nuevaId,
          tipo,
          fecha: new Date(Date.now() - 60_000).toISOString(),
          resultado: "error",
          detalle:
            "No se pudo leer «escaneo-0042.pdf»: la imagen está borrosa. Cargala a mano en la planilla.",
        });
      }
      return {
        ...c,
        activas: [...c.activas, activa],
        ejecuciones: [...ejemplos, ...c.ejecuciones],
        actividad: conActividad(c, "activo", `Activó «${auto.titulo}».`),
      };
    });
    return error ? resultado(error) : { ok: true, id: nuevaId };
  },

  async actualizarConfig(idActiva, config) {
    await esperar(700);
    return resultado(
      conCuenta((c) => ({
        ...c,
        activas: c.activas.map((a) =>
          a.id === idActiva ? { ...a, config, actualizadaEl: ahora() } : a,
        ),
      })),
    );
  },

  async pausar(idActiva) {
    await esperar(500);
    return resultado(
      conCuenta((c) => ({
        ...c,
        activas: c.activas.map((a) =>
          a.id === idActiva ? { ...a, estado: "pausada", actualizadaEl: ahora() } : a,
        ),
        actividad: conActividad(c, "pauso", `Pausó «${obtenerAutomatizacion(c.activas.find((a) => a.id === idActiva)?.tipo ?? "")?.titulo ?? "una automatización"}».`),
      })),
    );
  },

  async historialEntre(desde, hasta) {
    await esperar(300);
    inicializar();
    const cuenta = datos.sesion ? datos.cuentas[datos.sesion] : undefined;
    return (cuenta?.ejecuciones ?? [])
      .filter((e) => dentroDelRango(e.fecha, { desde, hasta }))
      .toSorted((a, b) => b.fecha.localeCompare(a.fecha))
      .slice(0, TOPE_HISTORIAL);
  },

  async eliminar(idActiva) {
    await esperar(500);
    return resultado(
      conCuenta((c) => ({
        ...c,
        activas: c.activas.filter((a) => a.id !== idActiva),
        actividad: conActividad(
          c,
          "elimino",
          `Eliminó «${obtenerAutomatizacion(c.activas.find((a) => a.id === idActiva)?.tipo ?? "")?.titulo ?? "una automatización"}». Su historial se conserva.`,
        ),
      })),
    );
  },

  async reanudar(idActiva) {
    await esperar(500);
    return resultado(
      conCuenta((c) => {
        const auto = obtenerAutomatizacion(c.activas.find((a) => a.id === idActiva)?.tipo ?? "");
        if (estaDeshabilitada(auto)) return MOTIVO_SIN_META;
        if (auto?.requiereMercadoPago && !c.mercadoPago?.conectada) {
          return "Para reanudarla, primero conectá tu cuenta de Mercado Pago.";
        }
        if (auto?.requiereMercadoLibre && !c.mercadoLibre?.conectada) {
          return "Para reanudarla, primero conectá tu cuenta de Mercado Libre.";
        }
        if (auto?.requiereWhatsApp && !c.whatsapp?.conectada) {
          return "Para reanudarla, primero conectá tu WhatsApp.";
        }
        if (auto?.requiereInstagram && !c.instagram?.conectada) {
          return "Para reanudarla, primero conectá tu cuenta de Instagram.";
        }
        if (auto?.requiereMessenger && !c.messenger?.conectada) {
          return "Para reanudarla, primero conectá tu página de Facebook.";
        }
        if (auto?.requiereGoogle && !c.google.conectada) {
          return "Para reanudarla, primero conectá tu cuenta de Google.";
        }
        return {
          ...c,
          activas: c.activas.map((a) =>
            a.id === idActiva ? { ...a, estado: "activa", actualizadaEl: ahora() } : a,
          ),
          actividad: conActividad(c, "reanudo", `Reanudó «${auto?.titulo ?? "una automatización"}».`),
        };
      }),
    );
  },

  async probarAhora(idActiva) {
    await esperar(2500);
    let detalle = "";
    const error = conCuenta((c) => {
      const activa = c.activas.find((a) => a.id === idActiva);
      const auto = obtenerAutomatizacion(activa?.tipo ?? "");
      if (!activa || !auto) return "No encontramos esa automatización.";
      if (activa.estado !== "activa") return "Para probarla, primero reanudala.";
      detalle = auto.detalleDemo;
      const fecha = ahora();
      return {
        ...c,
        activas: c.activas.map((a) => (a.id === idActiva ? { ...a, ultimaEjecucionEl: fecha, ultimaVueltaEl: fecha, ultimaVueltaOk: true } : a)),
        ejecuciones: [
          { id: id(), automatizacionId: idActiva, tipo: activa.tipo, fecha, resultado: "ok", detalle },
          ...c.ejecuciones,
        ],
      };
    });
    return error ? resultado(error) : { ok: true, prueba: { estado: "ok", detalle } };
  },

  async conectarGoogle() {
    await esperar(1200);
    return resultado(
      conCuenta((c) => ({
        ...c,
        google: {
          conectada: true,
          email: c.usuario.email,
          conectadaEl: ahora(),
          permisos: todosLosPermisos,
          vencidaEl: null,
        },
      })),
    );
  },

  async desconectarGoogle() {
    await esperar(600);
    return resultado(
      conCuenta((c) => ({
        ...c,
        google: googleDesconectado,
        // Sin Google no pueden funcionar: quedan pausadas.
        activas: c.activas.map((a) =>
          obtenerAutomatizacion(a.tipo)?.requiereGoogle && a.estado === "activa"
            ? { ...a, estado: "pausada", actualizadaEl: ahora() }
            : a,
        ),
      })),
    );
  },

  async conectarMercadoPago() {
    await esperar(1200);
    return resultado(
      conCuenta((c) => ({
        ...c,
        mercadoPago: { conectada: true, cuenta: c.usuario.email, conectadaEl: ahora(), vencidaEl: null },
      })),
    );
  },

  async conectarMercadoLibre() {
    await esperar(1200);
    return resultado(
      conCuenta((c) => ({
        ...c,
        mercadoLibre: { conectada: true, cuenta: "TUNEGOCIO", conectadaEl: ahora(), vencidaEl: null },
      })),
    );
  },

  async desconectarMercadoLibre() {
    await esperar(600);
    return resultado(
      conCuenta((c) => ({
        ...c,
        mercadoLibre: mercadoLibreDesconectado,
        // Sin la cuenta no pueden funcionar: quedan pausadas.
        activas: c.activas.map((a) =>
          obtenerAutomatizacion(a.tipo)?.requiereMercadoLibre && a.estado === "activa"
            ? { ...a, estado: "pausada", actualizadaEl: ahora() }
            : a,
        ),
      })),
    );
  },

  async desconectarMercadoPago() {
    await esperar(600);
    return resultado(
      conCuenta((c) => ({
        ...c,
        mercadoPago: mercadoPagoDesconectado,
        // Sin la cuenta no pueden funcionar: quedan pausadas.
        activas: c.activas.map((a) =>
          obtenerAutomatizacion(a.tipo)?.requiereMercadoPago && a.estado === "activa"
            ? { ...a, estado: "pausada", actualizadaEl: ahora() }
            : a,
        ),
      })),
    );
  },

  async conectarWhatsApp({ numeroId }) {
    await esperar(1200);
    return resultado(
      conCuenta((c) => ({
        ...c,
        whatsapp: { conectada: true, numero: "+54 9 11 5555-0000", numeroId, conectadaEl: ahora(), vencidaEl: null },
      })),
    );
  },

  async desconectarWhatsApp() {
    await esperar(600);
    return resultado(
      conCuenta((c) => ({
        ...c,
        whatsapp: whatsappDesconectado,
        // Sin WhatsApp no pueden funcionar: quedan pausadas.
        activas: c.activas.map((a) =>
          obtenerAutomatizacion(a.tipo)?.requiereWhatsApp && a.estado === "activa"
            ? { ...a, estado: "pausada", actualizadaEl: ahora() }
            : a,
        ),
      })),
    );
  },

  async conectarInstagram() {
    await esperar(1200);
    return resultado(
      conCuenta((c) => ({
        ...c,
        instagram: { conectada: true, cuenta: "@tu.negocio", conectadaEl: ahora(), vencidaEl: null },
      })),
    );
  },

  async conectarMessenger() {
    await esperar(1200);
    return resultado(
      conCuenta((c) => ({
        ...c,
        messenger: { conectada: true, cuenta: "Tu Negocio", conectadaEl: ahora(), vencidaEl: null },
      })),
    );
  },

  async desconectarMessenger() {
    await esperar(600);
    return resultado(
      conCuenta((c) => ({
        ...c,
        messenger: messengerDesconectado,
        // Sin la página no pueden funcionar: quedan pausadas.
        activas: c.activas.map((a) =>
          obtenerAutomatizacion(a.tipo)?.requiereMessenger && a.estado === "activa"
            ? { ...a, estado: "pausada", actualizadaEl: ahora() }
            : a,
        ),
      })),
    );
  },

  async desconectarInstagram() {
    await esperar(600);
    return resultado(
      conCuenta((c) => ({
        ...c,
        instagram: instagramDesconectado,
        // Sin Instagram no pueden funcionar: quedan pausadas.
        activas: c.activas.map((a) =>
          obtenerAutomatizacion(a.tipo)?.requiereInstagram && a.estado === "activa"
            ? { ...a, estado: "pausada", actualizadaEl: ahora() }
            : a,
        ),
      })),
    );
  },

  // En la demo no hay IA: se busca en el catálogo por las palabras del pedido.
  async recomendarAutomatizaciones(texto) {
    await esperar(800);
    const palabras = texto
      .toLowerCase()
      .split(/[^a-záéíóúñü0-9]+/)
      .filter((p) => p.length > 4);
    const puntaje = (a: (typeof habilitadas)[number]) => palabras.filter((p) => coincideBusqueda(a, p)).length;
    const sugerencias = [...habilitadas]
      .map((a) => ({ a, n: puntaje(a) }))
      .filter((x) => x.n > 0)
      .sort((x, y) => y.n - x.n)
      .slice(0, 3)
      .map(({ a }) => ({ slug: a.slug, motivo: a.beneficio }));
    return {
      ok: true,
      recomendacion: {
        entendido: texto.trim().slice(0, 200),
        cubre: sugerencias.length ? "parcial" : "no",
        falta: sugerencias.length ? "" : "En la demo buscamos por palabras: con tu cuenta, el asistente usa IA.",
        sugerencias,
      },
    };
  },

  async pedirAutomatizacion(texto, origen) {
    await esperar(400);
    const pedido: PedidoAutomatizacion = { id: id(), texto: texto.trim(), origen, estado: "recibido", respuesta: null, automatizacion: null, creadoEl: ahora() };
    return resultado(conCuenta((c) => ({ ...c, pedidosAutomatizacion: [pedido, ...(c.pedidosAutomatizacion ?? [])] })));
  },

  async avisarme(slug) {
    await esperar(400);
    return resultado(
      conCuenta((c) =>
        c.avisos.includes(slug) ? c : { ...c, avisos: [...c.avisos, slug] },
      ),
    );
  },

  // En la demo no hay Mercado Pago de verdad: no se puede devolver plata.
  async verPagoParaDevolver() {
    await esperar(300);
    return { ok: false, error: SIN_DEVOLUCIONES };
  },
  async pedirDevolucion() {
    return { ok: false, error: SIN_DEVOLUCIONES };
  },
  async aprobarDevolucion() {
    return { ok: false, error: SIN_DEVOLUCIONES };
  },
  async rechazarDevolucion() {
    return { ok: false, error: SIN_DEVOLUCIONES };
  },
  async marcarConversacionAtendida() {
    return { ok: false, error: "En la demo no llegan mensajes de WhatsApp ni de Instagram." };
  },
};

const SIN_DEVOLUCIONES = "En la demo no se puede devolver plata: conectá tu cuenta de Mercado Pago real.";
