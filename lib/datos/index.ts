/*
  Punto único de acceso a los datos. Las pantallas importan solo de acá.
  - Con Supabase configurado (.env.local): datos reales (./supabase).
  - Sin configurar: datos simulados en el navegador (./demo), como en la etapa 1.
*/
import type { AutomatizacionCatalogo } from "@/lib/catalogo/tipos";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { enumerar } from "@/lib/formato";
import * as demo from "./demo";
import * as real from "./supabase";
import type { EstadoApp, SlugAutomatizacion } from "./tipos";

export type * from "./tipos";

const implementacion = supabaseConfigurado ? real : demo;

export const useEstado = implementacion.useEstado;
export const acciones = implementacion.acciones;
export { capacidades, seEjecuta, sePuedeProbarAhora } from "./capacidades";

export function activaDe(estado: EstadoApp, tipo: SlugAutomatizacion) {
  return estado.activas.find((a) => a.tipo === tipo);
}

export function cantidadActivas(estado: EstadoApp) {
  return estado.activas.filter((a) => a.estado === "activa").length;
}

export type Cuenta = "mercadoPago" | "whatsapp" | "instagram" | "google";

export const nombreCuenta: Record<Cuenta, string> = {
  mercadoPago: "Mercado Pago",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  google: "Google",
};

/** Las cuentas que la empresa todavía tiene que conectar para usar esta automatización. */
export function cuentasFaltantes(estado: EstadoApp, auto: AutomatizacionCatalogo): Cuenta[] {
  const faltan: Cuenta[] = [];
  if (auto.requiereMercadoPago && !estado.mercadoPago.conectada) faltan.push("mercadoPago");
  if (auto.requiereWhatsApp && !estado.whatsapp.conectada) faltan.push("whatsapp");
  if (auto.requiereInstagram && !estado.instagram.conectada) faltan.push("instagram");
  if (auto.requiereGoogle && !estado.google.conectada) faltan.push("google");
  return faltan;
}

/** «tu cuenta de Mercado Pago y tu cuenta de Google» */
export function cuentasEnTexto(cuentas: Cuenta[]) {
  return enumerar(cuentas.map((c) => `tu cuenta de ${nombreCuenta[c]}`));
}
