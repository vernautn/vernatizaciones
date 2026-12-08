"use client";

import { useSearchParams } from "next/navigation";
import { ArrowLeft, CircleAlert, CircleCheck } from "lucide-react";
import { clasesBoton } from "@/components/ui/boton";

const MENSAJES = {
  ok: {
    titulo: "¡Gracias por escribir!",
    texto: "Recibimos tu mensaje. En breve te vamos a contactar.",
  },
  invalido: {
    titulo: "Faltan datos",
    texto: "Revisá que hayas completado tu nombre y un mail válido, y volvé a enviarlo.",
  },
  "no-disponible": {
    titulo: "Este formulario no está recibiendo mensajes",
    texto: "Probá contactarte por otro medio. Disculpá las molestias.",
  },
  error: {
    titulo: "No pudimos enviar tu mensaje",
    texto: "Probá de nuevo en un rato.",
  },
} as const;

/**
 * La ve el cliente de la empresa, no la empresa: sin la marca de la
 * plataforma, neutra y corta.
 */
export function FormularioEnviado() {
  const params = useSearchParams();
  const estado = (params.get("estado") ?? "ok") as keyof typeof MENSAJES;
  const { titulo, texto } = MENSAJES[estado] ?? MENSAJES.ok;
  const volver = params.get("volver");
  const salioBien = estado === "ok" || !(estado in MENSAJES);
  const Icono = salioBien ? CircleCheck : CircleAlert;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Icono aria-hidden className={salioBien ? "size-12 text-marca" : "size-12 text-alerta"} strokeWidth={1.75} />
      <h1 className="text-2xl font-semibold">{titulo}</h1>
      <p className="text-texto-2">{texto}</p>
      {volver && /^https?:\/\//.test(volver) && (
        <a href={volver} className={clasesBoton("secundario")}>
          <ArrowLeft aria-hidden className="size-4" />
          Volver
        </a>
      )}
    </main>
  );
}
