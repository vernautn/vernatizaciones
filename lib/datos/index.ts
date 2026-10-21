/*
  Punto único de acceso a los datos. Las pantallas importan solo de acá.
  - Con Supabase configurado (.env.local): datos reales (./supabase).
  - Sin configurar: datos simulados en el navegador (./demo), como en la etapa 1.
*/
import { supabaseConfigurado } from "@/lib/supabase/config";
import * as demo from "./demo";
import * as real from "./supabase";
import type { EstadoApp, SlugAutomatizacion } from "./tipos";

export type * from "./tipos";

const implementacion = supabaseConfigurado ? real : demo;

export const useEstado = implementacion.useEstado;
export const acciones = implementacion.acciones;
export { capacidades, seEjecuta } from "./capacidades";

export function activaDe(estado: EstadoApp, tipo: SlugAutomatizacion) {
  return estado.activas.find((a) => a.tipo === tipo);
}

export function cantidadActivas(estado: EstadoApp) {
  return estado.activas.filter((a) => a.estado === "activa").length;
}
