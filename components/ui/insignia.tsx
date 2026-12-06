import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Chip({
  children,
  icono,
  className,
}: {
  children: ReactNode;
  icono?: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-borde bg-tarjeta px-2.5 py-1 text-xs font-medium text-texto-2",
        className,
      )}
    >
      {icono}
      {children}
    </span>
  );
}

type TonoInsignia = "marca" | "exito" | "claro" | "neutro" | "error" | "alerta";

const tonos: Record<TonoInsignia, string> = {
  marca: "bg-marca-suave text-marca-oscuro",
  exito: "bg-exito-suave text-exito",
  claro: "bg-tarjeta text-texto",
  neutro: "bg-fondo text-texto-2",
  error: "bg-error-suave text-error",
  alerta: "bg-alerta-suave text-alerta",
};

export function Insignia({
  children,
  tono = "neutro",
  icono,
  className,
}: {
  children: ReactNode;
  tono?: TonoInsignia;
  icono?: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        tonos[tono],
        className,
      )}
    >
      {icono}
      {children}
    </span>
  );
}
