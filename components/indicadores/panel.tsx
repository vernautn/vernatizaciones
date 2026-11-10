"use client";

import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, ChartColumn, Minus } from "lucide-react";
import { BotonLink } from "@/components/ui/boton";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { Mensaje } from "@/components/ui/mensaje";
import { EncabezadoPagina, Seccion, Tarjeta } from "@/components/ui/tarjeta";
import { useEstado } from "@/lib/datos";
import { cn } from "@/lib/cn";
import { pesos } from "@/lib/formato";
import type { Indicadores } from "@/lib/indicadores/tipos";
import { Columnas, type DatoColumna } from "./columnas";

/*
  La pantalla «Indicadores»: los números del negocio que calcula «Indicadores
  del negocio» una vez por día con las planillas de la empresa (ventas, gastos
  y costos). Acá no se calcula nada: se muestra el último cálculo.
*/

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const nombreMes = (clave: string) => MESES[Number(clave.slice(5, 7)) - 1] ?? clave;
const fecha = (iso: string) => `${Number(iso.slice(8, 10))} de ${nombreMes(iso)}`;
const entero = (n: number) => pesos(Math.round(n));
const pct = (n: number) => `${Math.abs(n).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;

/** «12% más que…» con flecha: la dirección se lee en el texto y en el ícono, no solo en el color. */
function Variacion({ valor, contra, subirEsBueno = true }: { valor: number | null; contra: string; subirEsBueno?: boolean }) {
  if (valor === null) return <p className="mt-1 text-sm text-texto-2">Sin datos de {contra} para comparar.</p>;
  const igual = Math.abs(valor) < 0.05;
  const sube = valor > 0;
  const Icono = igual ? Minus : sube ? ArrowUpRight : ArrowDownRight;
  const bueno = igual ? null : sube === subirEsBueno;
  return (
    <p className="mt-1 flex items-center gap-1 text-sm text-texto-2">
      <Icono aria-hidden className={cn("size-4 shrink-0", bueno === null ? "text-texto-2" : bueno ? "text-marca" : "text-error")} />
      <span>
        <span className="font-semibold text-texto">{igual ? "Igual" : `${pct(valor)} ${sube ? "más" : "menos"}`}</span> que {contra}
      </span>
    </p>
  );
}

function Dato({ nombre, valor, children }: { nombre: string; valor: string; children?: ReactNode }) {
  return (
    <Tarjeta className="p-4 sm:p-5">
      <p className="text-sm text-texto-2">{nombre}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">{valor}</p>
      {children}
    </Tarjeta>
  );
}

const nota = "mt-1 text-sm text-texto-2";

function Objetivo({ i }: { i: Indicadores }) {
  const o = i.objetivo;
  if (!o) return null;
  const avance = o.avance ?? 0;
  const llego = o.falta <= 0;
  return (
    <Tarjeta>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="text-lg font-semibold">Objetivo de {nombreMes(i.mes.clave)}</h2>
        <p className="tabular-nums text-texto-2">
          <span className="font-semibold text-texto">{entero(i.mes.ventas)}</span> de {entero(o.monto)}
        </p>
      </div>
      {/* El riel es un paso más claro del mismo color: el avance se lee en toda la barra. */}
      <div
        role="meter"
        aria-label={`Avance del objetivo de ${nombreMes(i.mes.clave)}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.round(avance))}
        aria-valuetext={`${pct(avance)} del objetivo`}
        className="mt-4 h-3 overflow-hidden rounded-full bg-marca-borde"
      >
        <div className="h-full rounded-full bg-marca" style={{ width: `${Math.min(100, Math.max(0, avance))}%` }} />
      </div>
      <p className="mt-3 text-sm text-texto-2">
        <span className="font-semibold text-texto">{pct(avance)} del objetivo</span>, con {i.mes.dia} de {i.mes.dias} días del mes.{" "}
        {llego
          ? "¡Ya llegaste!"
          : `${
              o.ritmo === null || Math.abs(o.ritmo) < 0.05
                ? "Vas justo al ritmo que hace falta."
                : `Vas ${pct(o.ritmo)} ${o.ritmo > 0 ? "arriba" : "abajo"} del ritmo que hace falta.`
            }${o.porDia !== null ? ` Para llegar, hay que vender ${entero(o.porDia)} por día en lo que queda del mes.` : ""}`}
      </p>
    </Tarjeta>
  );
}

function Clientes({ i }: { i: Indicadores }) {
  const c = i.clientes;
  const maximo = Math.max(1, ...c.top.map((t) => t.ventas));
  const conMargen = c.top.some((t) => t.margen !== null);
  return (
    <Seccion
      id="indicadores-clientes"
      titulo="Tus clientes"
      descripcion={
        c.identificadas === null
          ? "Con las ventas que tienen cliente en tu planilla."
          : `Con las ventas que tienen cliente en tu planilla (${pct(c.identificadas)} de lo vendido en el último año; el resto es de mostrador).`
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Dato nombre="Compraron en los últimos 90 días" valor={c.activos.toLocaleString("es-AR")}>
          <p className={nota}>clientes distintos</p>
        </Dato>
        <Dato nombre={`Clientes nuevos en ${nombreMes(i.mes.clave)}`} valor={c.nuevos.toLocaleString("es-AR")}>
          <p className={nota}>
            y {c.recurrentes.toLocaleString("es-AR")} que ya {c.recurrentes === 1 ? "había" : "habían"} comprado antes
          </p>
        </Dato>
        <Dato nombre="Retención" valor={c.retencion === null ? "—" : pct(c.retencion)}>
          <p className={nota}>
            {c.retencion === null
              ? "Todavía no hay suficientes clientes de hace 3 a 6 meses para calcularla."
              : `de los ${c.baseRetencion} que compraron hace 3 a 6 meses volvieron a comprar en los últimos 3.`}
          </p>
        </Dato>
        <Dato nombre="Compraron más de una vez" valor={c.recompra === null ? "—" : pct(c.recompra)}>
          <p className={nota}>{c.recompra === null ? "Todavía hay pocos clientes para calcularlo." : "de tus clientes del último año."}</p>
        </Dato>
      </div>
      {c.top.length > 0 && (
        <Tarjeta>
          <h3 className="text-lg font-semibold">Los que más te compraron en el último año</h3>
          {conMargen && <p className={nota}>«Te dejó» es la venta menos el costo de lo que llevó (cuando reconocimos todos sus productos).</p>}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-texto-2">
                <tr>
                  <th scope="col" className="pb-2 pr-4 font-semibold">
                    Cliente
                  </th>
                  <th scope="col" className="pb-2 pr-4 font-semibold">
                    <span className="sr-only">Proporción de las ventas</span>
                  </th>
                  <th scope="col" className="pb-2 pr-4 text-right font-semibold">
                    Ventas
                  </th>
                  <th scope="col" className="pb-2 pr-4 text-right font-semibold">
                    Compras
                  </th>
                  {conMargen && (
                    <th scope="col" className="pb-2 text-right font-semibold">
                      Te dejó
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-borde">
                {c.top.map((t, n) => (
                  <tr key={`${t.nombre}-${n}`}>
                    <th scope="row" className="max-w-48 truncate py-2 pr-4 font-normal">
                      {t.nombre}
                    </th>
                    <td className="w-1/3 min-w-24 py-2 pr-4" aria-hidden>
                      <span className="block h-2 rounded-r-[4px] bg-marca" style={{ width: `${Math.max(2, (Math.max(0, t.ventas) / maximo) * 100)}%` }} />
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">{entero(t.ventas)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{t.compras}</td>
                    {conMargen && <td className="py-2 text-right tabular-nums">{t.margen === null ? "—" : entero(t.margen)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      )}
    </Seccion>
  );
}

export function PanelIndicadores() {
  const estado = useEstado();
  const guardados = estado.indicadores;
  const activa = estado.activas.find((a) => a.tipo === "indicadores");

  if (!guardados) {
    return (
      <div className="space-y-8">
        <EncabezadoPagina titulo="Indicadores" descripcion="Los números de tu negocio, calculados con tus planillas." />
        <EstadoVacio
          icono={<ChartColumn aria-hidden className="size-6" />}
          titulo={activa ? "Todavía no hay números para mostrar" : "Todavía no activaste los indicadores"}
          accion={
            activa ? (
              <BotonLink href="/activas" variante="secundario">
                Ir a Activas
              </BotonLink>
            ) : (
              <BotonLink href="/automatizaciones/indicadores/configurar">Activar «Indicadores del negocio»</BotonLink>
            )
          }
        >
          {estado.modoDemo
            ? "En la demo no se calculan números reales. Con tu cuenta conectada, «Indicadores del negocio» los calcula todos los días con tu planilla de ventas."
            : activa
              ? "«Indicadores del negocio» los calcula todos los días a la hora que elegiste. Si no querés esperar, usá «Probar ahora» en Activas."
              : "Activá «Indicadores del negocio» con tu planilla de ventas (y, si querés, la de gastos y la de costos): todos los días calcula las ventas del mes, cómo cerraría, el resultado y cómo vienen tus clientes."}
        </EstadoVacio>
      </div>
    );
  }

  const i = guardados.datos;
  const mes = nombreMes(i.mes.clave);
  const r = i.resultado;
  const porMes: DatoColumna[] = i.porMes.map((m) => ({
    etiqueta: nombreMes(m.mes).slice(0, 3),
    nombre: `${nombreMes(m.mes)} de ${m.mes.slice(0, 4)}`,
    valor: m.ventas,
    parcial: m.mes === i.mes.clave && i.mes.dia < i.mes.dias,
    extra: m.gastos === null ? undefined : [{ nombre: "Gastos", valor: entero(m.gastos) }, { nombre: "Resultado", valor: entero(m.ventas - m.gastos) }],
  }));
  const porDia: DatoColumna[] = i.porDia.map((d) => ({ etiqueta: String(Number(d.fecha.slice(8, 10))), nombre: fecha(d.fecha), valor: d.ventas }));

  return (
    <div className="space-y-10">
      <EncabezadoPagina
        titulo="Indicadores"
        descripcion={`Los números de tu negocio, calculados con tus planillas hasta el ${fecha(i.corte)} (el último día cerrado).`}
      />

      {i.ayer.anomalia && i.ayer.habitual !== null && (
        <Mensaje tono="alerta" titulo={i.ayer.anomalia === "baja" ? "Ayer vendiste mucho menos de lo habitual" : "Ayer vendiste mucho más de lo habitual"}>
          El {fecha(i.ayer.fecha)} vendiste {entero(i.ayer.ventas)}; un día igual solés vender {entero(i.ayer.habitual)} (el promedio de las
          últimas 8 semanas). {i.ayer.anomalia === "baja" ? "Puede ser un feriado, un día flojo o ventas sin cargar." : "Si no lo esperabas, revisá que no haya ventas cargadas dos veces."}
        </Mensaje>
      )}

      <section aria-label={`Resumen de ${mes}`} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Dato nombre={`Ventas de ${mes}`} valor={entero(i.mes.ventas)}>
          <Variacion valor={i.mes.variacion} contra={`${nombreMes(i.porMes.at(-2)?.mes ?? "")} a esta altura`} />
        </Dato>
        <Dato nombre="Cómo cerraría el mes" valor={i.mes.proyeccion === null ? "—" : entero(i.mes.proyeccion)}>
          <p className={nota}>
            {i.mes.proyeccion === null
              ? "Hacen falta al menos 4 semanas de ventas para estimarlo."
              : "Si seguís vendiendo como cada día de la semana de las últimas 8."}
          </p>
        </Dato>
        <Dato nombre="Ticket promedio" valor={i.mes.ticket === null ? "—" : entero(i.mes.ticket)}>
          <p className={nota}>
            {i.mes.cantidad.toLocaleString("es-AR")} {i.mes.cantidad === 1 ? "venta" : "ventas"} en el mes
          </p>
        </Dato>
        {r && r.resultado !== null && r.gastos !== null ? (
          <Dato nombre={`Resultado de ${mes}`} valor={entero(r.resultado)}>
            <p className={nota}>
              Ventas menos {entero(r.gastos)} de gastos de tu planilla{r.margen !== null ? ` (queda el ${pct(r.margen)} de lo vendido)` : ""}.
            </p>
          </Dato>
        ) : (
          <Dato nombre={`Ayer, ${fecha(i.ayer.fecha)}`} valor={entero(i.ayer.ventas)}>
            <p className={nota}>
              {i.ayer.habitual === null ? `${i.ayer.cantidad} ${i.ayer.cantidad === 1 ? "venta" : "ventas"}` : `Un día igual solés vender ${entero(i.ayer.habitual)}.`}
            </p>
          </Dato>
        )}
      </section>

      <Objetivo i={i} />

      {r && r.gananciaBruta !== null && r.costoVendido !== null && (
        <Tarjeta>
          <h2 className="text-lg font-semibold">Lo que deja lo que vendés</h2>
          <p className="mt-2 text-sm text-texto-2">
            En {mes}, lo vendido que pudimos comparar con tus costos dejó{" "}
            <span className="font-semibold text-texto">{entero(r.gananciaBruta)}</span> (costó {entero(r.costoVendido)}).
            {r.cobertura !== null && ` Es el ${pct(r.cobertura)} de las ventas del mes: en el resto no reconocimos los productos.`} El detalle por
            producto está en «Rentabilidad por producto».
          </p>
        </Tarjeta>
      )}

      <Seccion id="indicadores-ventas" titulo="Ventas" descripcion="Pasá el mouse por una columna (o usá las flechas del teclado) para ver el número exacto.">
        <div className="grid gap-4 xl:grid-cols-2">
          <Tarjeta>
            <h3 className="mb-4 text-lg font-semibold">Por mes, último año</h3>
            <Columnas titulo="Ventas por mes del último año" datos={porMes} formato={entero} cadaCuantasAngosto={2} notaParcial="mes en curso" />
          </Tarjeta>
          <Tarjeta>
            <h3 className="mb-4 text-lg font-semibold">Por día, últimos 30 días</h3>
            <Columnas titulo="Ventas por día de los últimos 30 días" datos={porDia} formato={entero} cadaCuantas={5} />
          </Tarjeta>
        </div>
      </Seccion>

      <Clientes i={i} />

      <p className="text-sm text-texto-2">
        Son cuentas sobre tus planillas (sin IA): si un número te llama la atención, revisá primero que las ventas y los gastos estén cargados. Se
        actualizan todos los días; los avisos (un día muy distinto de lo habitual, el objetivo cumplido) te llegan por mail.
      </p>
    </div>
  );
}
