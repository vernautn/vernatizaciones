import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function Tarjeta({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-tarjeta border border-borde bg-tarjeta p-5 sm:p-6",
        className,
      )}
      {...props}
    />
  );
}

export function Seccion({
  titulo,
  descripcion,
  acciones,
  children,
  className,
  id,
}: {
  titulo: string;
  descripcion?: string;
  acciones?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const idTitulo = id ? `${id}-titulo` : undefined;
  return (
    <section aria-labelledby={idTitulo} className={cn("space-y-4", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={idTitulo} className="text-xl font-semibold">
            {titulo}
          </h2>
          {descripcion && (
            <p className="mt-1 text-sm text-texto-2">{descripcion}</p>
          )}
        </div>
        {acciones}
      </div>
      {children}
    </section>
  );
}

export function EncabezadoPagina({
  titulo,
  descripcion,
  acciones,
}: {
  titulo: string;
  descripcion?: React.ReactNode;
  acciones?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
          {titulo}
        </h1>
        {descripcion && (
          <p className="mt-2 text-base text-texto-2">{descripcion}</p>
        )}
      </div>
      {acciones}
    </header>
  );
}
