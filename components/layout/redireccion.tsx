"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useEstado } from "@/lib/datos";
import { Cargando } from "./cargando";

/** Manda a cada uno a donde corresponde según su sesión. */
export function Redireccion() {
  const estado = useEstado();
  const router = useRouter();

  useEffect(() => {
    if (!estado.cargado) return;
    if (!estado.usuario) router.replace("/ingresar");
    else if (!estado.empresa) router.replace("/onboarding");
    else router.replace("/inicio");
  }, [estado.cargado, estado.usuario, estado.empresa, router]);

  return <Cargando />;
}
