"use client";

import { Suspense, useId, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, SearchX } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { Mensaje } from "@/components/ui/mensaje";
import { useNotificar } from "@/components/ui/notificaciones";
import { EncabezadoPagina, Seccion } from "@/components/ui/tarjeta";
import {
  areas,
  automatizaciones,
  coincideBusqueda,
  esRecomendada,
  estaDeshabilitada,
  ordenarPorRecomendacion,
  proximamente,
  type Area,
  type AutomatizacionCatalogo,
} from "@/lib/catalogo";
import { acciones, activaDe, cuentasFaltantes, useEstado, type SlugProximamente } from "@/lib/datos";
import { cn } from "@/lib/cn";
import { Asistente } from "./asistente";
import { PanelProbar } from "./panel-probar";
import { TarjetaAutomatizacion, TarjetaDestacada, TarjetaProximamente } from "./tarjeta-automatizacion";

/** Cuántas tarjetas del catálogo se muestran por vez (5 filas de 2). */
const TANDA = 10;

export function Catalogo() {
  const estado = useEstado();
  const router = useRouter();
  const notificar = useNotificar();
  const [busqueda, setBusqueda] = useState("");
  const [area, setArea] = useState<Area | "todas">("todas");
  const [probando, setProbando] = useState<AutomatizacionCatalogo | null>(null);
  const [apertura, setApertura] = useState(0);
  const [avisando, setAvisando] = useState<SlugProximamente | null>(null);
  // Sin filtros se muestran de a TANDA (5 filas de 2); buscando o por área, todas las que coinciden.
  const [mostradas, setMostradas] = useState(TANDA);
  const idBusqueda = useId();

  const filtro = (a: { area: Area } & Parameters<typeof coincideBusqueda>[0]) =>
    (area === "todas" || a.area === area) && coincideBusqueda(a, busqueda);

  // Las deshabilitadas (Meta) van al final: se ven, pero no ocupan el lugar de las que se pueden activar.
  const disponibles = useMemo(() => {
    const ordenadas = ordenarPorRecomendacion(automatizaciones, estado.empresa);
    return [...ordenadas.filter((a) => !estaDeshabilitada(a)), ...ordenadas.filter(estaDeshabilitada)];
  }, [estado.empresa]);
  const futuras = useMemo(
    () => ordenarPorRecomendacion(proximamente, estado.empresa),
    [estado.empresa],
  );
  const disponiblesFiltradas = disponibles.filter(filtro);
  const futurasFiltradas = futuras.filter(filtro);
  const total = disponiblesFiltradas.length + futurasFiltradas.length;
  // La destacada: la primera recomendada que todavía no activó (solo sin filtros).
  const sinFiltros = area === "todas" && busqueda.trim() === "";
  const destacada = sinFiltros
    ? disponiblesFiltradas.find(
        (a) => esRecomendada(a, estado.empresa) && !activaDe(estado, a.slug) && !estaDeshabilitada(a),
      )
    : undefined;
  const sinDestacada = disponiblesFiltradas.filter((a) => a !== destacada);
  const enGrilla = sinFiltros ? sinDestacada.slice(0, mostradas) : sinDestacada;
  const quedan = sinDestacada.length - enGrilla.length;

  function probar(auto: AutomatizacionCatalogo) {
    setProbando(auto);
    setApertura((n) => n + 1);
  }

  function irAActivar(auto: AutomatizacionCatalogo) {
    if (estaDeshabilitada(auto)) return;
    if (cuentasFaltantes(estado, auto).length > 0 && !activaDe(estado, auto.slug)) {
      router.push(`/conexiones?para=${auto.slug}`);
      return;
    }
    router.push(`/automatizaciones/${auto.slug}/configurar`);
  }

  async function avisarme(slug: SlugProximamente) {
    setAvisando(slug);
    const r = await acciones.avisarme(slug);
    setAvisando(null);
    if (r.ok) notificar("Listo, te vamos a avisar por mail cuando esté disponible.");
    else notificar(r.error, "error");
  }

  function limpiar() {
    setBusqueda("");
    setArea("todas");
  }

  return (
    <div className="space-y-8">
      <EncabezadoPagina
        titulo="¿Qué querés dejar de hacer a mano?"
      />

      <Suspense fallback={null}>
        <MensajeBienvenida />
      </Suspense>

      <Asistente onElegir={irAActivar} />

      <div className="space-y-4">
        <div className="relative max-w-xl">
          <label htmlFor={idBusqueda} className="sr-only">
            Buscar automatizaciones
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-texto-2"
          />
          <input
            id={idBusqueda}
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscá: facturas, cobros, Gmail…"
            className="block min-h-12 w-full rounded-full border border-borde bg-tarjeta pl-11 pr-4 text-base placeholder:text-texto-2 hover:border-texto-2/40"
          />
        </div>

        <div
          role="group"
          aria-label="Filtrar por área"
          className="sin-barra -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {areas.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={area === a.id}
              onClick={() => setArea(a.id)}
              className={cn(
                "min-h-11 shrink-0 rounded-full px-4 text-[0.9375rem] font-semibold transition-colors",
                area === a.id ? "bg-tinta text-white" : "bg-tarjeta text-texto hover:bg-marca-suave",
              )}
            >
              {a.nombre}
            </button>
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          {total === 1 ? "Se muestra 1 automatización" : `Se muestran ${total} automatizaciones`}
        </p>
      </div>

      {total === 0 && (
        <EstadoVacio
          icono={<SearchX aria-hidden className="size-6" />}
          titulo="No encontramos automatizaciones con esa búsqueda"
          accion={
            <Boton variante="secundario" onClick={limpiar}>
              Ver todas
            </Boton>
          }
        >
          Probá con otra palabra o elegí «Todas» en las áreas.
        </EstadoVacio>
      )}

      {disponiblesFiltradas.length > 0 && (
        <Seccion
          id="para-empezar"
          titulo={sinFiltros ? "Para empezar" : "Resultados"}
          descripcion="Probalas con datos de ejemplo antes de activarlas."
        >
          {destacada && <TarjetaDestacada auto={destacada} onProbar={() => probar(destacada)} onActivar={() => irAActivar(destacada)} />}
          <div className="grid gap-4 sm:grid-cols-2">
            {enGrilla.map((auto) => (
              <TarjetaAutomatizacion
                key={auto.slug}
                auto={auto}
                recomendada={esRecomendada(auto, estado.empresa)}
                estado={activaDe(estado, auto.slug)?.estado}
                deshabilitada={estaDeshabilitada(auto)}
                onProbar={() => probar(auto)}
                onActivar={() => irAActivar(auto)}
              />
            ))}
          </div>
          {quedan > 0 && (
            <div className="mt-6 flex justify-center">
              <Boton variante="secundario" onClick={() => setMostradas((n) => n + TANDA)}>
                Ver más ({quedan === 1 ? "queda 1" : `quedan ${quedan}`})
              </Boton>
            </div>
          )}
        </Seccion>
      )}

      {futurasFiltradas.length > 0 && (
        <Seccion
          id="proximamente"
          titulo="Próximamente"
          descripcion="Estamos trabajando en estas. Tocá «Avisarme» y te contamos cuando estén listas."
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {futurasFiltradas.map((auto) => (
              <TarjetaProximamente
                key={auto.slug}
                auto={auto}
                recomendada={esRecomendada(auto, estado.empresa)}
                avisado={estado.avisos.includes(auto.slug)}
                avisando={avisando === auto.slug}
                onAvisarme={() => avisarme(auto.slug)}
              />
            ))}
          </div>
        </Seccion>
      )}

      <PanelProbar
        key={apertura}
        auto={probando}
        abierto={probando !== null}
        yaActiva={probando ? Boolean(activaDe(estado, probando.slug)) : false}
        deshabilitada={estaDeshabilitada(probando ?? undefined)}
        onCerrar={() => setProbando(null)}
        onActivar={() => {
          if (!probando) return;
          const auto = probando;
          setProbando(null);
          irAActivar(auto);
        }}
      />
    </div>
  );
}

function MensajeBienvenida() {
  const params = useSearchParams();
  const estado = useEstado();
  const [cerrado, setCerrado] = useState(false);
  if (params.get("bienvenida") !== "1" || cerrado) return null;
  return (
    <Mensaje
      tono="exito"
      titulo={`¡Listo, ${estado.empresa?.nombre ?? "tu empresa"} ya está creada!`}
      acciones={
        <Boton variante="fantasma" onClick={() => setCerrado(true)}>
          Entendido
        </Boton>
      }
    >
      Pusimos primero las automatizaciones que más le sirven a tu negocio. Empezá probando una.
    </Mensaje>
  );
}
