import { Chip } from "@/components/ui/insignia";
import { nombreHerramienta, type Herramienta } from "@/lib/catalogo";
import { iconoHerramienta } from "./iconos";

/** Bloque "Cuando… / Entonces…" con los pasos numerados. */
export function CuandoEntonces({ cuando, entonces }: { cuando: string; entonces: string[] }) {
  return (
    <div className="rounded-xl bg-fondo p-4 text-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-texto-2">Cuando…</p>
      <p className="mt-1 font-semibold">{cuando}</p>
      <p className="mt-4 text-xs font-bold uppercase tracking-wide text-texto-2">Entonces…</p>
      <ol className="mt-2 space-y-2">
        {entonces.map((paso, i) => (
          <li key={paso} className="flex gap-2.5">
            <span
              aria-hidden
              className="flex size-5 shrink-0 items-center justify-center rounded-full border border-marca-borde bg-tarjeta text-[11px] font-bold text-marca"
            >
              {i + 1}
            </span>
            <span>{paso}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ChipsHerramientas({ herramientas }: { herramientas: Herramienta[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Herramientas que usa">
      {herramientas.map((h) => {
        const Icono = iconoHerramienta[h];
        return (
          <li key={h}>
            <Chip icono={<Icono aria-hidden className="size-3.5" strokeWidth={2} />}>
              {nombreHerramienta[h]}
            </Chip>
          </li>
        );
      })}
    </ul>
  );
}
