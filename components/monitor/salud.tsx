"use client";

import { CircleAlert, CircleCheck, Clock, Pause, TriangleAlert } from "lucide-react";
import { Insignia } from "@/components/ui/insignia";
import { cn } from "@/lib/cn";
import type { TextoSalud, TonoSalud } from "@/lib/datos/salud-texto";

export { textoDeSalud, type TextoSalud, type TonoSalud } from "@/lib/datos/salud-texto";

const iconos = {
  marca: CircleCheck,
  alerta: TriangleAlert,
  error: CircleAlert,
  neutro: Pause,
} as const;

const colores: Record<TonoSalud, string> = {
  marca: "text-exito",
  alerta: "text-alerta",
  error: "text-error",
  neutro: "text-texto-2",
};

export function InsigniaSalud({ texto }: { texto: TextoSalud }) {
  const Icono = texto.tono === "alerta" && texto.corto === "Se va a reintentar" ? Clock : iconos[texto.tono];
  return (
    <Insignia tono={texto.tono === "marca" ? "exito" : texto.tono} icono={<Icono aria-hidden className="size-3.5" />}>
      {texto.corto}
    </Insignia>
  );
}

export function IconoSalud({ tono, className }: { tono: TonoSalud; className?: string }) {
  const Icono = iconos[tono];
  return <Icono aria-hidden className={cn("size-5 shrink-0", colores[tono], className)} />;
}
