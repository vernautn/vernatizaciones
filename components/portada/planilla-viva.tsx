"use client";

import { useState } from "react";
import { Check, CreditCard, Mail, Table2 } from "lucide-react";
import { cn } from "@/lib/cn";

/*
  Lo primero que se ve en la página de inicio: se prende una automatización y
  una venta de Mercado Pago se carga sola en la planilla de una panadería. Es una ilustración (datos inventados), no una
  captura: la planilla va oculta para los lectores de pantalla y se describe en texto.
  El interruptor funciona: al apagarlo se apaga la luz y la venta nueva desaparece; al prenderlo vuelve.
  La primera vez se prende solo con la animación de globals.css; después de tocarlo, todo pasa con transiciones.
*/

const TITULOS = ["Cliente", "Detalle", "Monto", "Cómo pagó"];
const FILAS = [
  ["Carla Ruiz", "Torta de chocolate", "$ 24.000", "Transferencia"],
  ["Martín Gómez", "Medialunas x 12", "$ 9.600", "Efectivo"],
  ["Lucía Fernández", "Pan dulce x 2", "$ 31.500", "Débito"],
];
const NUEVA = ["Ana López", "Caja de alfajores", "$ 18.200", "Mercado Pago"];

// En celular no entran «Detalle» ni «Cómo pagó»: se ocultan esas columnas.
const COLUMNAS = "grid-cols-[2rem_1fr_6.5rem] md:grid-cols-[2.25rem_1.1fr_1.2fr_6rem_1fr]";
const oculta = (i: number) => (i === 1 || i === 3 ? "hidden md:block" : "");
const alineada = (i: number) => (i === 2 ? "text-right tabular-nums" : "");

function Fila({ numero, celdas, clase }: { numero: number; celdas: string[]; clase?: string }) {
  return (
    <div className={cn("grid border-t border-borde", COLUMNAS, clase)}>
      <span className="py-2.5 text-center text-[13px] text-texto-2">{numero}</span>
      {celdas.map((c, i) => (
        <span key={i} className={cn("min-h-11 truncate border-l border-borde px-3 py-2.5", oculta(i), alineada(i))}>
          {c}
        </span>
      ))}
    </div>
  );
}

function Etiqueta({ children, className, visible }: { children: React.ReactNode; className: string; visible: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute z-20 hidden min-h-10 items-center gap-2 rounded-xl bg-tarjeta px-3.5 text-[15px] font-medium shadow-[0_10px_26px_-12px_rgb(15_42_31/0.4)] transition-[opacity,translate] duration-300 lg:inline-flex",
        !visible && "translate-y-2 opacity-0",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function PlanillaViva({ className }: { className?: string }) {
  const [prendida, setPrendida] = useState(true);
  // Hasta que lo tocan, manda la animación de entrada; después, las transiciones.
  const [tocada, setTocada] = useState(false);
  const [vueltas, setVueltas] = useState(0);

  function cambiar() {
    setTocada(true);
    setPrendida((p) => !p);
    setVueltas((v) => v + 1);
  }

  return (
    <div
      className={cn(
        "cielo relative flex min-h-[25rem] items-end justify-center overflow-hidden rounded-[28px] px-4 pt-[9rem] sm:px-12 lg:min-h-[34rem] lg:px-28 lg:pt-[10rem]",
        className,
      )}
    >
      <p className="sr-only">
        Ejemplo con datos inventados: con la automatización que carga las ventas prendida, una compra de Ana López por
        $ 18.200, pagada con Mercado Pago, se agrega sola al final de la planilla.
      </p>
      {/* La luz que se enciende cuando se prende la automatización (globals.css). */}
      <span
        aria-hidden
        className={cn(
          "absolute left-1/2 top-[4.5rem] aspect-square w-[clamp(16rem,34vw,26rem)] rounded-full bg-white/45",
          tocada ? "-translate-x-1/2 transition-[opacity,scale] duration-700 ease-out" : "luz-enciende",
          tocada && !prendida && "scale-[0.82] opacity-0",
        )}
      />
      <button
        type="button"
        role="switch"
        aria-checked={prendida}
        onClick={cambiar}
        className="absolute left-1/2 top-6 z-20 flex min-h-11 -translate-x-1/2 cursor-pointer items-center gap-5 whitespace-nowrap rounded-2xl bg-tarjeta px-5 py-3.5 text-[15px] font-semibold shadow-[0_14px_34px_-14px_rgb(15_42_31/0.4)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marca sm:text-lg lg:top-10"
      >
        Cargar mis ventas solas
        <span
          aria-hidden
          className={cn(
            "relative h-[30px] w-[52px] shrink-0 rounded-full",
            tocada ? "transition-colors duration-300" : "interruptor-fondo",
            prendida ? "bg-exito" : "bg-[#b8c9bf]",
          )}
        >
          <span
            className={cn(
              "absolute right-[3px] top-[3px] size-6 rounded-full bg-white",
              tocada ? "transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" : "interruptor-perilla",
              !prendida && "-translate-x-[22px]",
            )}
          />
        </span>
      </button>

      <div
        aria-hidden
        className="relative z-10 w-full max-w-[54rem] overflow-hidden rounded-t-[18px] bg-tarjeta text-left text-[15px] shadow-[0_-4px_60px_-16px_rgb(15_42_31/0.35)]"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 font-semibold">
          <Table2 className="size-5 text-exito" strokeWidth={2} />
          Ventas de noviembre
        </div>
        <Fila numero={1} celdas={TITULOS} clase="font-semibold text-texto-2" />
        {FILAS.map((f, i) => (
          <Fila key={f[0]} numero={i + 2} celdas={f} />
        ))}
        {prendida ? (
          // La clave nueva vuelve a correr el resaltado cada vez que se prende.
          <Fila
            key={vueltas}
            numero={5}
            celdas={NUEVA}
            clase={cn("fila-nueva font-semibold", tocada && "[animation-delay:350ms]")}
          />
        ) : (
          <Fila numero={5} celdas={["", "", "", ""]} />
        )}
        <Fila numero={6} celdas={["", "", "", ""]} />
      </div>

      <Etiqueta className="left-[4.5%] top-[34%]" visible={prendida}>
        <CreditCard aria-hidden className="size-[18px] text-marca" strokeWidth={2} />
        Entró un pago
      </Etiqueta>
      <Etiqueta className="right-[3.5%] top-[46%]" visible={prendida}>
        <Check aria-hidden className="size-[18px] text-exito" strokeWidth={2.4} />
        Venta cargada
      </Etiqueta>
      <Etiqueta className="bottom-1 left-[1.6%]" visible={prendida}>
        <Mail aria-hidden className="size-[18px] text-marca" strokeWidth={2} />
        Comprobante enviado
      </Etiqueta>
    </div>
  );
}
