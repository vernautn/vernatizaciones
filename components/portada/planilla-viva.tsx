import { Check, CreditCard, Mail, Table2 } from "lucide-react";
import { cn } from "@/lib/cn";

/*
  Lo primero que se ve en la página de inicio: se prende una automatización y
  una venta de Mercado Pago se carga sola en la planilla de una panadería. Es una ilustración (datos inventados), no una
  captura: por eso va como imagen con su descripción.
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

function Etiqueta({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <span
      className={cn(
        "absolute z-20 hidden min-h-10 items-center gap-2 rounded-xl bg-tarjeta px-3.5 text-[15px] font-medium shadow-[0_10px_26px_-12px_rgb(15_42_31/0.4)] lg:inline-flex",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function PlanillaViva({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Ejemplo con datos inventados: se activa la automatización que carga las ventas y una compra de Ana López por $ 18.200, pagada con Mercado Pago, se agrega sola al final de la planilla."
      className={cn(
        "cielo relative flex min-h-[25rem] items-end justify-center overflow-hidden rounded-[28px] px-4 pt-[9rem] sm:px-12 lg:min-h-[34rem] lg:px-28 lg:pt-[10rem]",
        className,
      )}
    >
      {/* La luz que se enciende cuando se prende la automatización (globals.css). */}
      <span
        aria-hidden
        className="luz-enciende absolute left-1/2 top-[4.5rem] aspect-square w-[clamp(16rem,34vw,26rem)] rounded-full bg-white/45"
      />
      <span
        aria-hidden
        className="absolute left-1/2 top-6 z-20 flex -translate-x-1/2 items-center gap-5 whitespace-nowrap rounded-2xl bg-tarjeta px-5 py-3.5 text-[15px] font-semibold shadow-[0_14px_34px_-14px_rgb(15_42_31/0.4)] sm:text-lg lg:top-10"
      >
        Cargar mis ventas solas
        <span className="interruptor-fondo relative h-[30px] w-[52px] shrink-0 rounded-full bg-exito">
          <span className="interruptor-perilla absolute right-[3px] top-[3px] size-6 rounded-full bg-white" />
        </span>
      </span>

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
        <Fila numero={5} celdas={NUEVA} clase="fila-nueva font-semibold" />
        <Fila numero={6} celdas={["", "", "", ""]} />
      </div>

      <Etiqueta className="left-[4.5%] top-[34%]">
        <CreditCard aria-hidden className="size-[18px] text-marca" strokeWidth={2} />
        Entró un pago
      </Etiqueta>
      <Etiqueta className="right-[3.5%] top-[46%]">
        <Check aria-hidden className="size-[18px] text-exito" strokeWidth={2.4} />
        Venta cargada
      </Etiqueta>
      <Etiqueta className="bottom-1 left-[1.6%]">
        <Mail aria-hidden className="size-[18px] text-marca" strokeWidth={2} />
        Comprobante enviado
      </Etiqueta>
    </div>
  );
}
