import { cn } from "@/lib/cn";
import { MARCA } from "@/lib/marca";

/** Logo: marca geométrica + nombre. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        aria-hidden
        viewBox="0 0 32 32"
        className="size-8 shrink-0"
        fill="none"
      >
        <rect width="32" height="32" rx="9" className="fill-tinta" />
        <path
          d="M9 10.5 14.5 22 22 11.5"
          stroke="white"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="23.2" cy="9.4" r="3.2" className="fill-marca-borde" />
      </svg>
      <span className="font-titulo text-lg font-bold tracking-tight">
        {MARCA}
      </span>
    </span>
  );
}
