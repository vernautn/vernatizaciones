/*
  Punto único de acceso a los datos. Las pantallas importan solo de acá.
  Etapa 1: datos simulados en el navegador (./demo).
  Etapa 2: se cambia por la implementación con Supabase.
*/
export { acciones, useEstado } from "./demo";
export type * from "./tipos";

import type { EstadoApp, SlugAutomatizacion } from "./tipos";

export function activaDe(estado: EstadoApp, tipo: SlugAutomatizacion) {
  return estado.activas.find((a) => a.tipo === tipo);
}

export function cantidadActivas(estado: EstadoApp) {
  return estado.activas.filter((a) => a.estado === "activa").length;
}
