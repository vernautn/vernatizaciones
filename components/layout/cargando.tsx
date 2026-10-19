import { LoaderCircle } from "lucide-react";

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div role="status" className="flex min-h-[50dvh] items-center justify-center gap-3 text-texto-2">
      <LoaderCircle aria-hidden className="size-5 animate-spin" />
      <span className="text-sm font-medium">{texto}</span>
    </div>
  );
}
