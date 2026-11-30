import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

type Tono = "info" | "exito" | "alerta" | "error";

const tonos: Record<Tono, { clases: string; Icono: typeof Info }> = {
  info: { clases: "border-borde bg-tarjeta text-texto", Icono: Info },
  exito: {
    clases: "border-exito-borde bg-exito-suave text-texto",
    Icono: CircleCheck,
  },
  alerta: {
    clases: "border-alerta-borde bg-alerta-suave text-texto",
    Icono: TriangleAlert,
  },
  error: {
    clases: "border-error-borde bg-error-suave text-texto",
    Icono: CircleAlert,
  },
};

const colorIcono: Record<Tono, string> = {
  info: "text-texto-2",
  exito: "text-exito",
  alerta: "text-alerta",
  error: "text-error",
};

/** Mensaje en línea (no es un toast): avisos, aclaraciones y errores. */
export function Mensaje({
  tono = "info",
  titulo,
  children,
  acciones,
  className,
  role,
}: {
  tono?: Tono;
  titulo?: string;
  children?: ReactNode;
  acciones?: ReactNode;
  className?: string;
  role?: "status" | "alert";
}) {
  const { clases, Icono } = tonos[tono];
  return (
    <div
      role={role}
      className={cn(
        "flex flex-col gap-3 rounded-tarjeta border p-4 sm:flex-row sm:items-start",
        clases,
        className,
      )}
    >
      <div className="flex flex-1 gap-3">
        <Icono
          aria-hidden
          className={cn("mt-0.5 size-5 shrink-0", colorIcono[tono])}
        />
        <div className="space-y-1 text-sm">
          {titulo && <p className="font-semibold">{titulo}</p>}
          {children && <div className="text-texto-2">{children}</div>}
        </div>
      </div>
      {acciones && <div className="flex shrink-0 flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}
