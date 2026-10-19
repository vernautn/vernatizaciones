"use client";

import { ArrowRight, Bell, Check, FlaskConical, Pencil, Sparkles } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Insignia } from "@/components/ui/insignia";
import {
  nombreArea,
  type AutomatizacionCatalogo,
  type ProximamenteCatalogo,
} from "@/lib/catalogo";
import type { EstadoAutomatizacion } from "@/lib/datos";
import { IconoAutomatizacion } from "./iconos";
import { ChipsHerramientas, CuandoEntonces } from "./partes";

function Cabecera({
  auto,
  recomendada,
  extra,
}: {
  auto: AutomatizacionCatalogo | ProximamenteCatalogo;
  recomendada: boolean;
  extra?: React.ReactNode;
}) {
  return (
    <>
      <div className="flex items-start gap-3">
        <IconoAutomatizacion nombre={auto.icono} />
        <div className="flex flex-1 flex-wrap items-center justify-between gap-2 pt-0.5">
          <p className="text-xs font-bold uppercase tracking-wide text-texto-2">
            {nombreArea[auto.area]}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {recomendada && (
              <Insignia tono="marca" icono={<Sparkles aria-hidden className="size-3.5" />}>
                Recomendada para vos
              </Insignia>
            )}
            {extra}
          </div>
        </div>
      </div>
      <h3 className="mt-4 text-xl font-semibold leading-snug">{auto.titulo}</h3>
      <p className="mt-1 text-texto-2">{auto.beneficio}</p>
    </>
  );
}

export function TarjetaAutomatizacion({
  auto,
  recomendada,
  estado,
  onProbar,
  onActivar,
}: {
  auto: AutomatizacionCatalogo;
  recomendada: boolean;
  estado?: EstadoAutomatizacion;
  onProbar: () => void;
  onActivar: () => void;
}) {
  const insigniaEstado =
    estado === "activa" ? (
      <Insignia tono="marca" icono={<Check aria-hidden className="size-3.5" />}>
        Activa
      </Insignia>
    ) : estado ? (
      <Insignia tono="neutro">Pausada</Insignia>
    ) : null;

  return (
    <article className="flex flex-col rounded-tarjeta border border-borde bg-tarjeta p-5 sm:p-6">
      <Cabecera auto={auto} recomendada={recomendada} extra={insigniaEstado} />
      <div className="mt-5 flex-1 space-y-4">
        <CuandoEntonces cuando={auto.cuando} entonces={auto.entonces} />
        <ChipsHerramientas herramientas={auto.herramientas} />
      </div>
      <div className="mt-6 grid grid-cols-2 gap-2 border-t border-borde pt-5">
        <Boton
          variante="secundario"
          onClick={onProbar}
          icono={<FlaskConical aria-hidden className="size-4" />}
          aria-label={`Probar ${auto.titulo}`}
        >
          Probar
        </Boton>
        {estado ? (
          <Boton
            variante="suave"
            onClick={onActivar}
            icono={<Pencil aria-hidden className="size-4" />}
            aria-label={`Editar configuración de ${auto.titulo}`}
          >
            Editar
          </Boton>
        ) : (
          <Boton onClick={onActivar} aria-label={`Activar ${auto.titulo}`}>
            Activar
            <ArrowRight aria-hidden className="size-4" />
          </Boton>
        )}
      </div>
    </article>
  );
}

export function TarjetaProximamente({
  auto,
  recomendada,
  avisado,
  avisando,
  onAvisarme,
}: {
  auto: ProximamenteCatalogo;
  recomendada: boolean;
  avisado: boolean;
  avisando: boolean;
  onAvisarme: () => void;
}) {
  return (
    <article className="flex flex-col rounded-tarjeta border border-dashed border-borde bg-tarjeta/70 p-5 sm:p-6">
      <Cabecera
        auto={auto}
        recomendada={recomendada}
        extra={<Insignia tono="alerta">Próximamente</Insignia>}
      />
      <div className="mt-5 flex-1 space-y-4">
        <CuandoEntonces cuando={auto.cuando} entonces={auto.entonces} />
        <ChipsHerramientas herramientas={auto.herramientas} />
      </div>
      <div className="mt-6 border-t border-borde pt-5">
        {avisado ? (
          <p className="flex min-h-11 items-center gap-2 text-sm font-semibold text-marca">
            <Check aria-hidden className="size-4" />
            Listo, te vamos a avisar cuando esté disponible.
          </p>
        ) : (
          <Boton
            variante="secundario"
            onClick={onAvisarme}
            cargando={avisando}
            icono={<Bell aria-hidden className="size-4" />}
            className="w-full"
            aria-label={`Avisarme cuando esté disponible ${auto.titulo}`}
          >
            Avisarme
          </Boton>
        )}
      </div>
    </article>
  );
}
