"use client";

import { Suspense, useId } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleAlert, CircleCheck, History } from "lucide-react";
import { Cargando } from "@/components/layout/cargando";
import { BotonLink } from "@/components/ui/boton";
import { Campo, Selector } from "@/components/ui/campo";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { EncabezadoPagina } from "@/components/ui/tarjeta";
import { automatizaciones, tituloDe } from "@/lib/catalogo";
import { useEstado, type ResultadoEjecucion } from "@/lib/datos";
import { fechaHora } from "@/lib/formato";

export function Historial() {
  return (
    <div className="space-y-8">
      <EncabezadoPagina
        titulo="Historial"
        descripcion="Cada vez que una automatización se ejecutó, cuándo fue y cómo salió."
      />
      <Suspense fallback={<Cargando />}>
        <ListaHistorial />
      </Suspense>
    </div>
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

  function filtrar(clave: string, valor: string, porDefecto: string) {
    const nuevos = new URLSearchParams(params);
    if (valor === porDefecto) nuevos.delete(clave);
    else nuevos.set(clave, valor);
    const query = nuevos.toString();
    router.replace(query ? `/historial?${query}` : "/historial", { scroll: false });
  }
  const idTipo = useId();
  const idResultado = useId();

  const lista = estado.ejecuciones
    .filter((e) => tipo === "todas" || e.tipo === tipo)
    .filter((e) => resultado === "todos" || e.resultado === resultado)
    .toSorted((a, b) => b.fecha.localeCompare(a.fecha));

  if (estado.ejecuciones.length === 0) {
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
      <div className="flex flex-col gap-4 sm:flex-row">
        <Campo id={idTipo} etiqueta="Automatización" className="sm:w-72">
          <Selector id={idTipo} value={tipo} onChange={(e) => filtrar("automatizacion", e.target.value, "todas")}>
            <option value="todas">Todas</option>
            {automatizaciones.map((a) => (
              <option key={a.slug} value={a.slug}>
                {a.titulo}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo id={idResultado} etiqueta="Resultado" className="sm:w-48">
          <Selector id={idResultado} value={resultado} onChange={(e) => filtrar("resultado", e.target.value, "todos")}>
            <option value="todos">Todos</option>
            <option value="ok">OK</option>
            <option value="error">Error</option>
          </Selector>
        </Campo>
      </div>

      <p className="text-sm text-texto-2" aria-live="polite">
        {lista.length === 1 ? "1 ejecución" : `${lista.length} ejecuciones`}
        {estado.modoDemo && " · en la demo son de ejemplo"}
      </p>

      {lista.length === 0 ? (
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
