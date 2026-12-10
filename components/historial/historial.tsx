"use client";

import { Suspense, useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, CircleAlert, CircleCheck, History, UserRound } from "lucide-react";
import { Cargando } from "@/components/layout/cargando";
import { Boton, BotonLink } from "@/components/ui/boton";
import { Campo, Entrada, Selector } from "@/components/ui/campo";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { EncabezadoPagina } from "@/components/ui/tarjeta";
import { automatizaciones, tituloDe } from "@/lib/catalogo";
import { acciones, useEstado, type Ejecucion, type ResultadoEjecucion } from "@/lib/datos";
import { TOPE_HISTORIAL } from "@/lib/datos/tipos";
import { fechaValida, rangoDeFechas } from "@/lib/historial/fechas";
import { cn } from "@/lib/cn";
import { fechaHora } from "@/lib/formato";

export function Historial() {
  return (
    <div className="space-y-8">
      <EncabezadoPagina
        titulo="Historial"
        descripcion="Cada vez que una automatización se ejecutó, cuándo fue y cómo salió. Y los cambios que se hicieron en tu cuenta."
      />
      <Suspense fallback={<Cargando />}>
        <Vistas />
      </Suspense>
    </div>
  );
}

/** Las dos vistas del Historial: la elegida va en la URL (?vista=cambios), como los filtros. */
function Vistas() {
  const params = useSearchParams();
  const cambios = params.get("vista") === "cambios";
  const pestanias = [
    { href: "/historial", texto: "Ejecuciones", activa: !cambios },
    { href: "/historial?vista=cambios", texto: "Cambios en tu cuenta", activa: cambios },
  ];
  return (
    <div className="space-y-6">
      <nav aria-label="Vistas del historial" className="flex gap-1 border-b border-borde">
        {pestanias.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            replace
            scroll={false}
            aria-current={p.activa ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex min-h-11 items-center border-b-2 px-4 text-sm font-semibold transition-colors",
              p.activa ? "border-marca text-marca" : "border-transparent text-texto-2 hover:text-texto",
            )}
          >
            {p.texto}
          </Link>
        ))}
      </nav>
      {cambios ? <ListaActividad /> : <ListaHistorial />}
    </div>
  );
}

/** Quién hizo cada cambio en la cuenta, y lo que hizo el sistema solo (reintentos, recuperaciones, avisos). */
function ListaActividad() {
  const estado = useEstado();
  if (estado.actividad.length === 0) {
    return (
      <EstadoVacio icono={<History aria-hidden className="size-6" />} titulo="Todavía no hay cambios">
        Acá vas a ver cuándo se activa, pausa o configura una automatización, quién lo hizo y lo que hacemos solos para
        que todo siga andando.
      </EstadoVacio>
    );
  }
  return (
    <ul className="divide-y divide-borde rounded-tarjeta border border-borde bg-tarjeta">
      {estado.actividad.map((a) => (
        <li key={a.id} className="flex gap-3 p-4 text-sm">
          {a.quien ? (
            <UserRound aria-hidden className="mt-0.5 size-5 shrink-0 text-texto-2" />
          ) : (
            <Bot aria-hidden className="mt-0.5 size-5 shrink-0 text-marca" />
          )}
          <div className="min-w-0 flex-1">
            <p>{a.detalle}</p>
            <p className="mt-0.5 text-texto-2">
              {fechaHora(a.fecha)} · {a.quien ?? "Automático"}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Resultado({ resultado }: { resultado: ResultadoEjecucion }) {
  return resultado === "ok" ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-marca-suave px-2.5 py-1 text-xs font-bold text-marca">
      <CircleCheck aria-hidden className="size-3.5" /> OK
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-error-suave px-2.5 py-1 text-xs font-bold text-error">
      <CircleAlert aria-hidden className="size-3.5" /> Error
    </span>
  );
}

function ListaHistorial() {
  const estado = useEstado();
  const params = useSearchParams();
  const router = useRouter();
  // Los filtros viven en la URL: así se pueden compartir y los links desde otras pantallas filtran directo.
  const tipo = params.get("automatizacion") ?? "todas";
  const resultado = params.get("resultado") ?? "todos";
  const desde = fechaValida(params.get("desde"));
  const hasta = fechaValida(params.get("hasta"));
  const conFechas = Boolean(desde || hasta);

  // Sin fechas alcanzan las últimas 200 que ya están cargadas; con fechas se
  // consulta la base, así se encuentran también las más viejas.
  const clave = `${desde ?? ""}|${hasta ?? ""}`;
  const [porFecha, setPorFecha] = useState<{ clave: string; lista: Ejecucion[] | null } | null>(null);
  useEffect(() => {
    if (!conFechas) return;
    let vigente = true;
    const rango = rangoDeFechas(desde, hasta);
    void acciones.historialEntre(rango.desde, rango.hasta).then((lista) => {
      if (vigente) setPorFecha({ clave, lista });
    });
    return () => {
      vigente = false;
    };
  }, [clave, conFechas, desde, hasta]);
  const buscando = conFechas && porFecha?.clave !== clave;
  const fallo = conFechas && !buscando && porFecha?.lista === null;
  const base = conFechas ? (buscando ? [] : (porFecha?.lista ?? [])) : estado.ejecuciones;

  function filtrar(clave: string, valor: string, porDefecto: string) {
    const nuevos = new URLSearchParams(params);
    if (valor === porDefecto) nuevos.delete(clave);
    else nuevos.set(clave, valor);
    const query = nuevos.toString();
    router.replace(query ? `/historial?${query}` : "/historial", { scroll: false });
  }
  const idTipo = useId();
  const idResultado = useId();
  const idDesde = useId();
  const idHasta = useId();

  function limpiarFechas() {
    const nuevos = new URLSearchParams(params);
    nuevos.delete("desde");
    nuevos.delete("hasta");
    const query = nuevos.toString();
    router.replace(query ? `/historial?${query}` : "/historial", { scroll: false });
  }

  const lista = base
    .filter((e) => tipo === "todas" || e.tipo === tipo)
    .filter((e) => resultado === "todos" || e.resultado === resultado)
    .toSorted((a, b) => b.fecha.localeCompare(a.fecha));

  if (estado.ejecuciones.length === 0 && !conFechas) {
    return (
      <EstadoVacio
        icono={<History aria-hidden className="size-6" />}
        titulo="Todavía no hay ejecuciones"
        accion={<BotonLink href="/automatizaciones">Ver automatizaciones</BotonLink>}
      >
        Cuando tus automatizaciones se ejecuten, acá vas a ver cada vez que lo hicieron y cómo salió.
      </EstadoVacio>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
        <Campo id={idTipo} etiqueta="Automatización" className="sm:w-64">
          <Selector id={idTipo} value={tipo} onChange={(e) => filtrar("automatizacion", e.target.value, "todas")}>
            <option value="todas">Todas</option>
            {automatizaciones.map((a) => (
              <option key={a.slug} value={a.slug}>
                {a.titulo}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo id={idResultado} etiqueta="Resultado" className="sm:w-36">
          <Selector id={idResultado} value={resultado} onChange={(e) => filtrar("resultado", e.target.value, "todos")}>
            <option value="todos">Todos</option>
            <option value="ok">OK</option>
            <option value="error">Error</option>
          </Selector>
        </Campo>
        <Campo id={idDesde} etiqueta="Desde" className="sm:w-40">
          <Entrada
            id={idDesde}
            type="date"
            value={desde ?? ""}
            max={hasta ?? undefined}
            onChange={(e) => filtrar("desde", e.target.value, "")}
          />
        </Campo>
        <Campo id={idHasta} etiqueta="Hasta" className="sm:w-40">
          <Entrada
            id={idHasta}
            type="date"
            value={hasta ?? ""}
            min={desde ?? undefined}
            onChange={(e) => filtrar("hasta", e.target.value, "")}
          />
        </Campo>
        {conFechas && (
          <Boton variante="fantasma" className="self-start whitespace-nowrap sm:self-end" onClick={limpiarFechas}>
            Quitar fechas
          </Boton>
        )}
      </div>

      <p className="text-sm text-texto-2" aria-live="polite">
        {buscando
          ? "Buscando…"
          : fallo
            ? "No pudimos buscar en esas fechas. Probá de nuevo en un rato."
            : lista.length === 1
              ? "1 ejecución"
              : `${lista.length} ejecuciones`}
        {!buscando && !fallo && conFechas && base.length >= TOPE_HISTORIAL &&
          ` · mostramos las ${TOPE_HISTORIAL} más nuevas: achicá las fechas para ver las demás`}
        {!conFechas && estado.ejecuciones.length >= 200 && " · las 200 más nuevas: elegí fechas para ver las anteriores"}
        {estado.modoDemo && " · en la demo son de ejemplo"}
      </p>

      {buscando || fallo ? null : lista.length === 0 ? (
        <p className="rounded-tarjeta border border-dashed border-borde bg-tarjeta px-6 py-10 text-center text-sm text-texto-2">
          No hay ejecuciones con estos filtros.
        </p>
      ) : (
        <>
          {/* Celular: tarjetas */}
          <ul className="space-y-3 md:hidden">
            {lista.map((e) => (
              <li key={e.id} className="rounded-tarjeta border border-borde bg-tarjeta p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold">{tituloDe(e.tipo)}</p>
                  <Resultado resultado={e.resultado} />
                </div>
                <p className="mt-1 text-sm text-texto-2">{fechaHora(e.fecha)}</p>
                <p className="mt-2 text-sm">{e.detalle}</p>
              </li>
            ))}
          </ul>

          {/* Escritorio: tabla */}
          <div className="hidden overflow-hidden rounded-tarjeta border border-borde bg-tarjeta md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Ejecuciones de tus automatizaciones</caption>
              <thead className="border-b border-borde bg-fondo/60 text-xs uppercase tracking-wide text-texto-2">
                <tr>
                  <th scope="col" className="px-5 py-3 font-bold">Fecha</th>
                  <th scope="col" className="px-5 py-3 font-bold">Automatización</th>
                  <th scope="col" className="px-5 py-3 font-bold">Resultado</th>
                  <th scope="col" className="px-5 py-3 font-bold">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borde">
                {lista.map((e) => (
                  <tr key={e.id} className="align-top">
                    <td className="whitespace-nowrap px-5 py-4 text-texto-2">{fechaHora(e.fecha)}</td>
                    <td className="px-5 py-4 font-semibold">{tituloDe(e.tipo)}</td>
                    <td className="px-5 py-4">
                      <Resultado resultado={e.resultado} />
                    </td>
                    <td className="px-5 py-4">{e.detalle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
