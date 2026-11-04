import { cn } from "@/lib/cn";

/*
  Lo primero que se ve en la página de inicio: una planilla de ventas de una
  panadería donde una venta de Mercado Pago se carga sola. Es una ilustración
  (datos inventados), no una captura: por eso va como imagen con su descripción.
*/

const TITULOS = ["Hora", "Cliente", "Detalle", "Monto", "Cómo pagó"];
const FILAS = [
  ["09:42", "Carla Ruiz", "Torta de chocolate", "$ 24.000", "Transferencia"],
  ["11:15", "Martín Gómez", "Medialunas x 12", "$ 9.600", "Efectivo"],
  ["16:08", "Lucía Fernández", "Pan dulce x 2", "$ 31.500", "Débito"],
];
const NUEVA = ["17:31", "Ana López", "Caja de alfajores", "$ 18.200", "Crédito, 3 cuotas"];

// En celular no entran «Hora» ni «Detalle»: se ocultan esas columnas (y sus letras), como en una planilla.
const COLUMNAS = "grid-cols-[1.75rem_1fr_4.75rem_7.75rem] sm:grid-cols-[2.25rem_3.5rem_1fr_1fr_5.75rem_7.5rem]";
const oculta = (i: number) => (i === 0 || i === 2 ? "hidden sm:block" : "");
const alineada = (i: number) => (i === 3 ? "text-right tabular-nums" : "");

function Fila({ numero, celdas, clase, titulo }: { numero: number; celdas: string[]; clase?: string; titulo?: boolean }) {
  return (
    <div className={cn("grid border-b border-borde", COLUMNAS, clase)}>
      <span className="border-r border-borde bg-fondo py-2 text-center text-[11px] text-texto-2">{numero}</span>
      {celdas.map((c, i) => (
        <span
          key={i}
          className={cn(
            "truncate border-r border-borde px-2 py-2 last:border-r-0",
            titulo && "font-semibold",
            oculta(i),
            alineada(i),
          )}
        >
          {c}
        </span>
      ))}
    </div>
  );
}

export function PlanillaViva({ className }: { className?: string }) {
  return (
    <figure className={cn("w-full", className)}>
      <div
        role="img"
        aria-label="Ejemplo: la planilla de ventas de una panadería. Una venta de Ana López por $ 18.200, pagada con Mercado Pago, se agrega sola al final."
        className="overflow-hidden rounded-tarjeta border border-borde bg-tarjeta text-[12px] shadow sm:text-[13px]-[0_24px_48px_-28px_rgb(14_110_88/0.35)]"
      >
        <div aria-hidden className="flex items-center gap-2 border-b border-borde px-4 py-3">
          <span className="size-2.5 rounded-full bg-borde" />
          <span className="size-2.5 rounded-full bg-borde" />
          <span className="size-2.5 rounded-full bg-borde" />
          <span className="ml-2 font-semibold">Ventas</span>
          <span className="text-texto-2">Panadería Doña Rosa</span>
        </div>
        <div aria-hidden>
          <div className={cn("grid border-b border-borde bg-fondo text-center text-[11px] text-texto-2", COLUMNAS)}>
            <span className="border-r border-borde py-1" />
            {["A", "B", "C", "D", "E"].map((letra, i) => (
              <span key={letra} className={cn("border-r border-borde py-1 last:border-r-0", oculta(i))}>
                {letra}
              </span>
            ))}
          </div>
          <Fila numero={1} celdas={TITULOS} titulo />
          {FILAS.map((f, i) => (
            <Fila key={f[0]} numero={i + 2} celdas={f} />
          ))}
          <Fila numero={5} celdas={NUEVA} clase="fila-nueva" />
          <Fila numero={6} celdas={["", "", "", "", ""]} clase="border-b-0" />
        </div>
      </div>
      <figcaption className="nota-fila-nueva mt-3 flex items-start gap-2 text-sm text-texto-2">
        <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-marca" />
        <span>
          La fila 5 la cargó sola «Pago de Mercado Pago → venta registrada», a los pocos minutos del pago. Al cliente le
          llegó el comprobante por mail.
        </span>
      </figcaption>
    </figure>
  );
}
