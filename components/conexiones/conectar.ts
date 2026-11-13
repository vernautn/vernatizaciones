"use client";

import { useEffect, useState } from "react";

/**
 * Si se vuelve con «Atrás» desde Google, Mercado Pago, Instagram o Facebook,
 * el navegador puede restaurar la página tal cual quedó, con el botón en
 * «Conectando…».
 */
export function useConectando() {
  const [conectando, setConectando] = useState(false);
  useEffect(() => {
    const alVolver = (e: PageTransitionEvent) => {
      if (e.persisted) setConectando(false);
    };
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, []);
  return [conectando, setConectando] as const;
}

/**
 * Ida y vuelta por la pantalla de autorización (ver app/api/google,
 * app/api/mercadopago, app/api/instagram y app/api/messenger). Es un route
 * handler que redirige afuera: hace falta navegación completa. ?para= vuelve
 * después a esa automatización.
 */
export function irAConectar(ruta: string) {
  const para = new URLSearchParams(window.location.search).get("para");
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`${ruta}${para ? `?para=${encodeURIComponent(para)}` : ""}`);
}
