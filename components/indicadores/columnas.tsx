"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

/*
  Un gráfico de columnas de una sola serie (ventas por mes o por día). Una
  columna por dato, desde una sola base, en el color de la marca; un dato
  parcial (el mes en curso) va en el mismo tono más claro. Al pasar el mouse o
  con las flechas del teclado se ve el valor de cada columna; los mismos
  números están en la tabla de abajo («Ver como tabla»).
*/

export interface DatoColumna {
  /** Lo que va abajo de la columna (corto) y en el detalle (completo). */
  etiqueta: string;
  nombre: string;
  valor: number;
  /** Dato parcial: se dibuja más claro. */
  parcial?: boolean;
  /** Renglones extra para el detalle y la tabla. */
  extra?: { nombre: string; valor: string }[];
}

/** Un tope «redondo» para el eje: 1, 2, 2,5 o 5 por una potencia de 10. */
function tope(maximo: number) {
  if (maximo <= 0) return 1;
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  for (const paso of [1, 2, 2.5, 5, 10]) if (maximo <= paso * potencia) return paso * potencia;
  return 10 * potencia;
}

/** «$ 1,2 M», «$ 350 mil», «$ 900»: para el eje (los valores exactos van en el detalle). */
export function pesosCorto(n: number) {
  const abs = Math.abs(n);
  const numero = (x: number) => x.toLocaleString("es-AR", { maximumFractionDigits: x < 10 ? 1 : 0 });
  if (abs >= 1_000_000) return `$ ${numero(n / 1_000_000)} M`;
  if (abs >= 10_000) return `$ ${numero(n / 1000)} mil`;
  return `$ ${n.toLocaleString("es-AR", { maximumFractionDigits: 0 })}`;
}

export function Columnas({
  titulo,
  datos,
  formato,
  cadaCuantas = 1,
  cadaCuantasAngosto = cadaCuantas,
  notaParcial,
}: {
  /** Para lectores de pantalla y la tabla. */
  titulo: string;
  datos: DatoColumna[];
  formato: (n: number) => string;
  /** Cada cuántas columnas se escribe la etiqueta de abajo (con muchas, no entran todas). */
  cadaCuantas?: number;
  /** Lo mismo, en pantallas angostas (celular). */
  cadaCuantasAngosto?: number;
  /** Qué significa la columna más clara. */
  notaParcial?: string;
}) {
  const id = useId();
  const [activa, setActiva] = useState<number | null>(null);
  const maximo = tope(Math.max(0, ...datos.map((d) => d.valor)));
  const lineas = [1, 0.5, 0];
  const dato = activa === null ? null : datos[activa];

  function alTeclear(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const ultimo = datos.length - 1;
    setActiva((i) => {
      if (e.key === "Home") return 0;
      if (e.key === "End") return ultimo;
      const desde = i ?? ultimo;
      return Math.min(ultimo, Math.max(0, desde + (e.key === "ArrowLeft" ? -1 : 1)));
    });
  }

  return (
    <div>
      <div
        role="group"
        aria-label={`${titulo}. Usá las flechas para recorrer los valores.`}
        aria-describedby={`${id}-detalle`}
        tabIndex={0}
        onKeyDown={alTeclear}
        onFocus={() => setActiva((i) => i ?? datos.length - 1)}
        onBlur={() => setActiva(null)}
        onPointerLeave={() => setActiva(null)}
        className="relative rounded-control"
      >
        <div className="flex">
          {/* El eje: pocos valores redondos. */}
          <div aria-hidden className="flex h-44 w-16 shrink-0 flex-col justify-between pr-2 text-right text-xs tabular-nums text-texto-2">
            {lineas.map((l) => (
              <span key={l} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
                {pesosCorto(maximo * l)}
              </span>
            ))}
          </div>
          <div className="relative min-w-0 flex-1">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 flex h-44 flex-col justify-between">
              {lineas.map((l) => (
                <span key={l} className="block h-px bg-borde" />
              ))}
            </div>
            <div className="relative flex h-44 items-end">
              {datos.map((d, i) => (
                // El área sensible es toda la franja de la columna, no solo lo pintado.
                <div
                  key={d.nombre}
                  onPointerEnter={() => setActiva(i)}
                  className={cn("flex h-full min-w-0 flex-1 items-end justify-center", activa === i && "bg-fondo")}
                >
                  <span
                    className={cn(
                      "block w-full max-w-6 rounded-t-[4px]",
                      d.parcial ? "bg-marca-medio" : "bg-marca",
                    )}
                    style={{ height: `${Math.max(d.valor > 0 ? 1.5 : 0, (Math.max(0, d.valor) / maximo) * 100)}%`, marginInline: "1px" }}
                  />
                </div>
              ))}
            </div>
            <div aria-hidden className="mt-1.5 flex text-xs text-texto-2">
              {datos.map((d, i) => (
                <span key={d.nombre} className={cn("min-w-0 flex-1 text-center", activa === i && "font-semibold text-texto")}>
                  <span className="hidden sm:inline">{i % cadaCuantas === (datos.length - 1) % cadaCuantas ? d.etiqueta : ""}</span>
                  <span className="sm:hidden">{i % cadaCuantasAngosto === (datos.length - 1) % cadaCuantasAngosto ? d.etiqueta : ""}</span>
                </span>
              ))}
            </div>
            {/* El detalle de la columna activa: primero el valor, después de qué es. */}
            {dato && activa !== null && (
              <div
                aria-hidden
                className="pointer-events-none absolute top-0 z-10 w-max max-w-56 -translate-x-1/2 rounded-control border border-borde bg-tarjeta px-3 py-2 text-sm shadow-md"
                style={{ left: `clamp(5rem, ${((activa + 0.5) / datos.length) * 100}%, calc(100% - 5rem))` }}
              >
                <p className="font-semibold tabular-nums">{formato(dato.valor)}</p>
                <p className="text-xs text-texto-2">
                  {dato.nombre}
                  {dato.parcial && notaParcial ? ` · ${notaParcial}` : ""}
                </p>
                {dato.extra?.map((x) => (
                  <p key={x.nombre} className="text-xs text-texto-2">
                    {x.nombre}: <span className="tabular-nums text-texto">{x.valor}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Lo mismo, dicho para quien no ve el gráfico. */}
      <p id={`${id}-detalle`} className="sr-only" aria-live="polite">
        {dato ? `${dato.nombre}: ${formato(dato.valor)}${dato.extra?.map((x) => `, ${x.nombre} ${x.valor}`).join("") ?? ""}` : ""}
      </p>
      {notaParcial && datos.some((d) => d.parcial) && (
        <p className="mt-3 flex items-center gap-2 text-xs text-texto-2">
          <span aria-hidden className="inline-block size-2.5 rounded-[2px] bg-marca-medio" />
          {notaParcial.charAt(0).toUpperCase() + notaParcial.slice(1)}
        </p>
      )}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-texto-2 underline-offset-2 hover:underline">Ver como tabla</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">{titulo}</caption>
            <thead className="text-xs text-texto-2">
              <tr>
                <th scope="col" className="py-1.5 pr-4 font-semibold">
                  Período
                </th>
                <th scope="col" className="py-1.5 pr-4 text-right font-semibold">
                  Ventas
                </th>
                {datos[0]?.extra?.map((x) => (
                  <th key={x.nombre} scope="col" className="py-1.5 pr-4 text-right font-semibold">
                    {x.nombre}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {datos.map((d) => (
                <tr key={d.nombre}>
                  <th scope="row" className="py-1.5 pr-4 font-normal">
                    {d.nombre}
                    {d.parcial && notaParcial ? ` (${notaParcial})` : ""}
                  </th>
                  <td className="py-1.5 pr-4 text-right">{formato(d.valor)}</td>
                  {d.extra?.map((x) => (
                    <td key={x.nombre} className="py-1.5 pr-4 text-right">
                      {x.valor}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
