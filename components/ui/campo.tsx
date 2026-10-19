import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

const control =
  "block w-full rounded-control border border-borde bg-tarjeta px-3.5 text-base text-texto placeholder:text-texto-2/70 hover:border-texto-2/40 aria-[invalid=true]:border-error";

/**
 * Envuelve un control con su label, ayuda y error.
 * Los ids de ayuda y error se exponen para usarlos en aria-describedby.
 */
export function Campo({
  id,
  etiqueta,
  ayuda,
  error,
  opcional,
  children,
  className,
}: {
  id: string;
  etiqueta: string;
  ayuda?: ReactNode;
  error?: string;
  opcional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold">
        {etiqueta}
        {opcional && (
          <span className="font-normal text-texto-2"> (opcional)</span>
        )}
      </label>
      {children}
      {ayuda && (
        <p id={`${id}-ayuda`} className="text-sm text-texto-2">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function describirCampo(id: string, ayuda?: unknown, error?: unknown) {
  const ids = [ayuda ? `${id}-ayuda` : null, error ? `${id}-error` : null];
  return ids.filter(Boolean).join(" ") || undefined;
}

export function Entrada({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, "min-h-11 py-2", className)} {...props} />;
}

export function AreaTexto({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(control, "min-h-28 py-2.5 leading-relaxed", className)}
      {...props}
    />
  );
}

export function Selector({ className, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn(control, "min-h-11 py-2 pr-8", className)} {...props} />
  );
}
