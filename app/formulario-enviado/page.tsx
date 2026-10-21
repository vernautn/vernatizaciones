import { Suspense } from "react";
import type { Metadata } from "next";
import { FormularioEnviado } from "@/components/formulario/formulario-enviado";

export const metadata: Metadata = { title: "Formulario enviado" };

/** Adonde vuelve quien completa el formulario de contacto de la web de una empresa. */
export default function PaginaFormularioEnviado() {
  return (
    <Suspense fallback={null}>
      <FormularioEnviado />
    </Suspense>
  );
}
