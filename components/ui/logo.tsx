import { cn } from "@/lib/cn";
import { MARCA } from "@/lib/marca";

/*
  Logo (elegido por el usuario el 2026-12-10): un tilde en dos tonos y el nombre en dos tonos.
  El tramo corto del tilde y «verna» van en tinta; el tramo largo («lo que se enciende») y
  «tizaciones» van en el verde de la marca. El ícono de la pestaña es el mismo tilde sobre
  un recuadro oscuro (app/icon.svg).
*/

/** Solo el tilde, para usarlo suelto (por ejemplo, en un ícono). */
export function MarcaTilde({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="12 18 76 62" className={cn("h-7 w-auto shrink-0", className)} fill="none">
      <path d="M40 72 80 26" className="stroke-marca" strokeWidth="14" strokeLinecap="round" />
      <path d="M20 52 40 72" className="stroke-tinta" strokeWidth="14" strokeLinecap="round" />
    </svg>
  );
}

/** Logo: tilde + nombre. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <MarcaTilde />
      <span aria-hidden className="font-titulo text-xl font-extrabold tracking-[-0.03em]">
        <span className="text-tinta">{MARCA.slice(0, 5)}</span>
        <span className="text-marca">{MARCA.slice(5)}</span>
      </span>
      <span className="sr-only">{MARCA}</span>
    </span>
  );
}
