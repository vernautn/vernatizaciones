/*
  Punto único de acceso a los datos. Las pantallas importan solo de acá.
  - Con Supabase configurado (.env.local): datos reales (./supabase).
  - Sin configurar: datos simulados en el navegador (./demo), como en la etapa 1.
*/
import { obtenerAutomatizacion } from "@/lib/catalogo";
import type { AutomatizacionCatalogo } from "@/lib/catalogo/tipos";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { enumerar } from "@/lib/formato";
import * as demo from "./demo";
import * as real from "./supabase";
import { saludDe, type Salud } from "./salud";
import type { AutomatizacionActiva, EstadoApp, SlugAutomatizacion } from "./tipos";

export type * from "./tipos";

const implementacion = supabaseConfigurado ? real : demo;

export const useEstado = implementacion.useEstado;
export const acciones = implementacion.acciones;
export { capacidades, seEjecuta, sePuedeProbarAhora } from "./capacidades";
export { pideAtencion, type Salud } from "./salud";

export function activaDe(estado: EstadoApp, tipo: SlugAutomatizacion) {
  return estado.activas.find((a) => a.tipo === tipo);
}

export function cantidadActivas(estado: EstadoApp) {
  return estado.activas.filter((a) => a.estado === "activa").length;
}

export type Cuenta = "mercadoPago" | "mercadoLibre" | "whatsapp" | "instagram" | "messenger" | "google";

export const nombreCuenta: Record<Cuenta, string> = {
  mercadoPago: "Mercado Pago",
  mercadoLibre: "Mercado Libre",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  messenger: "Facebook",
  google: "Google",
};

/** Las cuentas que la empresa todavía tiene que conectar para usar esta automatización. */
export function cuentasFaltantes(estado: EstadoApp, auto: AutomatizacionCatalogo): Cuenta[] {
  const faltan: Cuenta[] = [];
  if (auto.requiereMercadoPago && !estado.mercadoPago.conectada) faltan.push("mercadoPago");
  if (auto.requiereMercadoLibre && !estado.mercadoLibre.conectada) faltan.push("mercadoLibre");
  if (auto.requiereWhatsApp && !estado.whatsapp.conectada) faltan.push("whatsapp");
  if (auto.requiereInstagram && !estado.instagram.conectada) faltan.push("instagram");
  if (auto.requiereMessenger && !estado.messenger.conectada) faltan.push("messenger");
  if (auto.requiereGoogle && !estado.google.conectada) faltan.push("google");
  return faltan;
}

/** «tu cuenta de Mercado Pago y tu cuenta de Google» */
export function cuentasEnTexto(cuentas: Cuenta[]) {
  return enumerar(cuentas.map((c) => `tu cuenta de ${nombreCuenta[c]}`));
}

/**
 * Cómo viene una automatización activa (monitor de Inicio y tarjetas de
 * Activas): si funciona, si está atrasada, si falló, si se va a reintentar o
 * si hay algo esperando al motor. Ver lib/datos/salud.ts.
 */
export function saludDeActiva(estado: EstadoApp, activa: AutomatizacionActiva, ahora: number): Salud {
  const auto = obtenerAutomatizacion(activa.tipo);
  const faltan = auto ? cuentasFaltantes(estado, auto) : [];
  // Conectada, pero dejó de dar permiso (la detecta /api/n8n/ejecuciones).
  if (auto?.requiereGoogle && estado.google.conectada && estado.google.vencidaEl) faltan.push("google");
  if (auto?.requiereMercadoPago && estado.mercadoPago.conectada && estado.mercadoPago.vencidaEl) faltan.push("mercadoPago");
  if (auto?.requiereMercadoLibre && estado.mercadoLibre.conectada && estado.mercadoLibre.vencidaEl) faltan.push("mercadoLibre");
  // El Historial viene del más nuevo al más viejo.
  const registro = estado.ejecuciones.find((e) => e.automatizacionId === activa.id);
  return saludDe(
    {
      estado: activa.estado,
      // En la demo no hay motor: nada se atrasa.
      frecuencia: estado.modoDemo ? undefined : auto?.frecuencia,
      creadaEl: activa.creadaEl,
      ultimaVueltaEl: activa.ultimaVueltaEl,
      ultimaVueltaOk: activa.ultimaVueltaOk,
      ultimaEjecucionEl: activa.ultimaEjecucionEl,
      reintentoEl: activa.reintentoEl,
      ultimoRegistro: registro && { fecha: registro.fecha, resultado: registro.resultado, detalle: registro.detalle },
      pendientes: estado.pendientes.filter((p) => p.automatizacionId === activa.id).length,
      faltaCuenta: faltan[0] && nombreCuenta[faltan[0]],
    },
    ahora,
  );
}

/** Si la automatización necesita esa cuenta. */
function necesita(auto: AutomatizacionCatalogo, cuenta: Cuenta) {
  if (cuenta === "google") return auto.requiereGoogle;
  if (cuenta === "mercadoPago") return Boolean(auto.requiereMercadoPago);
  if (cuenta === "mercadoLibre") return Boolean(auto.requiereMercadoLibre);
  if (cuenta === "whatsapp") return Boolean(auto.requiereWhatsApp);
  if (cuenta === "messenger") return Boolean(auto.requiereMessenger);
  return Boolean(auto.requiereInstagram);
}

/**
 * Qué automatizaciones usan una cuenta y la última ejecución de ellas que
 * salió bien (control de conexiones en la pantalla Conexiones).
 */
export function usoDeCuenta(estado: EstadoApp, cuenta: Cuenta) {
  const usan = estado.activas.filter((a) => {
    const auto = obtenerAutomatizacion(a.tipo);
    return auto ? necesita(auto, cuenta) : false;
  });
  return {
    funcionando: usan.filter((a) => a.estado === "activa"),
    enPausa: usan.filter((a) => a.estado !== "activa"),
    // El Historial viene del más nuevo al más viejo.
    ultimaBien: estado.ejecuciones.find((e) => e.resultado === "ok" && usan.some((a) => a.id === e.automatizacionId)),
  };
}
