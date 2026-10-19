import { useSyncExternalStore } from "react";

const UN_MINUTO = 60_000;
let cache = 0;

function leer() {
  // Se actualiza de a minutos para que el valor sea estable entre renders.
  const ahora = Date.now();
  if (ahora - cache >= UN_MINUTO) cache = ahora;
  return cache;
}

function suscribir(avisar: () => void) {
  const intervalo = window.setInterval(avisar, UN_MINUTO);
  return () => window.clearInterval(intervalo);
}

/**
 * La hora actual, solo en el navegador (en el servidor devuelve null).
 * Así el render es puro y Next puede prerenderizar la pantalla.
 */
export function useAhora(): number | null {
  return useSyncExternalStore(suscribir, leer, () => null);
}
