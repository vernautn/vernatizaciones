import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

type Variante = "primario" | "secundario" | "claro" | "suave" | "fantasma" | "peligro";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[0.9375rem] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const variantes: Record<Variante, string> = {
  primario: "bg-marca text-white hover:bg-marca-oscuro",
  secundario:
    "border border-texto bg-tarjeta text-texto hover:bg-marca-suave",
  // Sobre el cielo y otros fondos de color.
  claro: "bg-tarjeta text-texto hover:bg-marca-suave",
  suave: "bg-marca-suave text-texto hover:bg-marca-borde/60",
  fantasma: "text-texto-2 hover:bg-marca-suave hover:text-texto",
  peligro: "bg-error text-white hover:opacity-90",
};

export function clasesBoton(variante: Variante = "primario", extra?: string) {
  return cn(base, variantes[variante], extra);
}

type BotonProps = ComponentProps<"button"> & {
  variante?: Variante;
  cargando?: boolean;
  icono?: ReactNode;
};

export function Boton({
  variante = "primario",
  cargando = false,
  icono,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: BotonProps) {
  return (
    <button
      type={type}
      className={clasesBoton(variante, className)}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      {...props}
    >
      {cargando ? (
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
      ) : (
        icono
      )}
      {children}
    </button>
  );
}

type BotonLinkProps = ComponentProps<typeof Link> & {
  variante?: Variante;
  icono?: ReactNode;
};

export function BotonLink({
  variante = "primario",
  icono,
  className,
  children,
  ...props
}: BotonLinkProps) {
  return (
    <Link className={clasesBoton(variante, className)} {...props}>
      {icono}
      {children}
    </Link>
  );
}
