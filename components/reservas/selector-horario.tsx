"use client";

import { cn } from "@/lib/cn";
import type { DiaLibre } from "@/lib/reservas/horarios";

/*
  El selector de día y horario de las páginas públicas de turnos: la de
  reservas (components/reservas/pagina-reservas.tsx) y la del link de cada
  turno, para cambiarlo (components/turnos/pagina-turno.tsx).
*/

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export const partes = (fecha: string) => {
  const d = new Date(`${fecha}T12:00:00Z`);
  return { dia: DIAS[d.getUTCDay()], numero: d.getUTCDate(), mes: MESES[d.getUTCMonth()] };
};
/** «jueves 5 de nov». */
export const fechaLarga = (fecha: string) => {
  const { dia, numero, mes } = partes(fecha);
  return `${dia} ${numero} de ${mes}`;
};
export const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** La tira de días: los que no tienen turnos libres quedan deshabilitados. */
export function SelectorDias({
  dias,
  fecha,
  onElegir,
}: {
  dias: DiaLibre[];
  fecha: string | null;
  onElegir: (fecha: string) => void;
}) {
  return (
    <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2">
      {dias.map((d) => {
        const { dia: nombre, numero, mes } = partes(d.fecha);
        const sinTurnos = d.horas.length === 0;
        return (
          <button
            key={d.fecha}
            type="button"
            disabled={sinTurnos}
            aria-pressed={fecha === d.fecha}
            aria-label={`${fechaLarga(d.fecha)}${sinTurnos ? ", sin turnos" : `, ${d.horas.length} turnos libres`}`}
            onClick={() => onElegir(d.fecha)}
            className={cn(
              "flex w-16 shrink-0 snap-start flex-col items-center rounded-control border px-2 py-2.5 transition-colors",
              fecha === d.fecha
                ? "border-marca bg-marca text-white"
                : "border-borde bg-tarjeta hover:border-marca-borde hover:bg-marca-suave",
              sinTurnos && "cursor-not-allowed opacity-40 hover:border-borde hover:bg-tarjeta",
            )}
          >
            <span className="text-xs font-medium capitalize">{nombre.slice(0, 3)}</span>
            <span className="font-titulo text-xl font-semibold leading-tight">{numero}</span>
            <span className="text-xs">{mes}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Los horarios libres de un día. */
export function SelectorHoras({ horas, hora, onElegir }: { horas: string[]; hora: string | null; onElegir: (hora: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {horas.map((h) => (
        <Opcion key={h} elegida={hora === h} onClick={() => onElegir(h)} className="justify-center">
          {h}
        </Opcion>
      ))}
    </div>
  );
}

export function Opcion({
  elegida,
  onClick,
  className,
  children,
}: {
  elegida: boolean;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={elegida}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center rounded-control border px-4 text-sm font-semibold transition-colors",
        elegida
          ? "border-marca bg-marca text-white"
          : "border-borde bg-tarjeta text-texto hover:border-marca-borde hover:bg-marca-suave",
        className,
      )}
    >
      {children}
    </button>
  );
}
