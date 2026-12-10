"use client";

import { useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { Entrada } from "@/components/ui/campo";
import { aTextoArgentino, conBarras, deTextoArgentino } from "@/lib/fecha-texto";

/*
  Campo de fecha que siempre se escribe y se ve como dd/mm/aaaa (el
  <input type="date"> sigue el idioma de la computadora: en una en inglés muestra
  mm/dd/yyyy). value y onChange usan AAAA-MM-DD; mientras la fecha está incompleta
  o no existe, onChange recibe "" y el formulario no se puede mandar.
  El botón del calendario abre el selector del navegador sobre un campo oculto.
*/
export function EntradaFecha({
  id,
  value,
  onChange,
  min,
  max,
  required,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
  describedBy?: string;
}) {
  const [texto, setTexto] = useState(() => aTextoArgentino(value));
  const [ultimo, setUltimo] = useState(value);
  const oculto = useRef<HTMLInputElement>(null);
  const visible = useRef<HTMLInputElement>(null);

  // Si la fecha cambia desde afuera (por ejemplo, «Quitar fechas»), se muestra la nueva;
  // si es la misma que se está escribiendo, se deja el texto como está.
  if (value !== ultimo) {
    setUltimo(value);
    if ((deTextoArgentino(texto) ?? "") !== value) setTexto(aTextoArgentino(value));
  }

  const fueraDeRango = (iso: string) => (min && iso < min) || (max && iso > max);

  function escribir(nuevo: string, campo: HTMLInputElement) {
    const conFormato = conBarras(nuevo);
    setTexto(conFormato);
    const iso = deTextoArgentino(conFormato);
    const valida = iso && !fueraDeRango(iso) ? iso : null;
    campo.setCustomValidity(
      conFormato === "" || valida
        ? ""
        : iso
          ? `Elegí una fecha ${min && iso < min ? `desde el ${aTextoArgentino(min)}` : `hasta el ${aTextoArgentino(max)}`}.`
          : "Escribila como día/mes/año, por ejemplo 10/12/2026.",
    );
    onChange(valida ?? "");
  }

  const incompleta = texto !== "" && !value;

  return (
    <div className="relative">
      <Entrada
        ref={visible}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/aaaa"
        maxLength={10}
        required={required}
        value={texto}
        aria-invalid={incompleta || undefined}
        aria-describedby={describedBy}
        onChange={(e) => escribir(e.target.value, e.currentTarget)}
        className="pr-11"
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[inherit] text-texto-2 hover:text-texto"
        aria-label="Elegir en el calendario"
        onClick={() => {
          try {
            oculto.current?.showPicker();
          } catch {
            oculto.current?.focus();
          }
        }}
      >
        <CalendarDays aria-hidden className="size-4" />
      </button>
      <input
        ref={oculto}
        type="date"
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute bottom-0 right-0 size-px opacity-0"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          setTexto(aTextoArgentino(e.target.value));
          visible.current?.setCustomValidity("");
          onChange(e.target.value);
        }}
      />
    </div>
  );
}
