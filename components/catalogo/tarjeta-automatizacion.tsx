"use client";

import { Ban, Bell, Check, Pencil, Sparkles } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Insignia } from "@/components/ui/insignia";
import {
  MOTIVO_SIN_META,
  nombreArea,
  nombreHerramienta,
  type AutomatizacionCatalogo,
  type ProximamenteCatalogo,
} from "@/lib/catalogo";
import type { EstadoAutomatizacion } from "@/lib/datos";
import { enumerar } from "@/lib/formato";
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
          <p className="text-xs font-bold text-texto-2">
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
      <h3 className="mt-4 text-xl font-bold leading-snug">{auto.titulo}</h3>
      <p className="mt-1 text-texto-2">{auto.beneficio}</p>
    </>
  );
}

export function TarjetaAutomatizacion({
  auto,
  recomendada,
  estado,
  deshabilitada = false,
  onProbar,
  onActivar,
}: {
  auto: AutomatizacionCatalogo;
  recomendada: boolean;
  estado?: EstadoAutomatizacion;
  /** Hecha pero no se puede activar (hoy: las que usan Meta). */
  deshabilitada?: boolean;
  onProbar: () => void;
  onActivar: () => void;
}) {
  const insigniaEstado = deshabilitada ? (
    <Insignia tono="neutro" icono={<Ban aria-hidden className="size-3.5" />}>
      No disponible
    </Insignia>
  ) : estado === "activa" ? (
      <Insignia tono="exito" icono={<Check aria-hidden className="size-3.5" />}>
        Activa
      </Insignia>
    ) : estado ? (
      <Insignia tono="neutro">Pausada</Insignia>
    ) : null;

  return (
    <article className="flex flex-col rounded-tarjeta bg-tarjeta p-6">
      <div className="flex items-start justify-between gap-3">
        <IconoAutomatizacion nombre={auto.icono} />
        {insigniaEstado ??
          (recomendada && (
            <Insignia tono="marca" icono={<Sparkles aria-hidden className="size-3.5" />}>
              Recomendada
            </Insignia>
          ))}
      </div>
      <h3 className="mt-4 text-xl font-bold leading-snug">{auto.titulo}</h3>
      <p className="mt-1.5 text-texto-2">{auto.beneficio}</p>
      <div className="flex-1" />
      <p className="mt-5 text-sm text-texto-2">Usa {enumerar(auto.herramientas.map((h) => nombreHerramienta[h]))}</p>
      {deshabilitada && <p className="mt-2 text-sm text-texto-2">{MOTIVO_SIN_META}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {deshabilitada ? (
          <Boton disabled aria-label={`${auto.titulo}: no disponible`}>
            No disponible
          </Boton>
        ) : estado ? (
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
          </Boton>
        )}
        <Boton variante="secundario" onClick={onProbar} aria-label={`Probar ${auto.titulo}`}>
          Probar
        </Boton>
      </div>
    </article>
  );
}

/** La recomendada que va primero en el catálogo, con su «Cuando / Entonces». */
export function TarjetaDestacada({
  auto,
  onProbar,
  onActivar,
}: {
  auto: AutomatizacionCatalogo;
  onProbar: () => void;
  onActivar: () => void;
}) {
  return (
    <article className="cielo-suave grid items-center gap-8 rounded-[26px] p-6 sm:p-9 lg:grid-cols-2">
      <div>
        <Insignia tono="claro" icono={<Sparkles aria-hidden className="size-3.5" />}>
          Recomendada para vos
        </Insignia>
        <h3 className="mt-3 text-[28px] font-bold leading-tight">{auto.titulo}</h3>
        <p className="mt-3 text-lg">{auto.beneficio}</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Boton onClick={onActivar} aria-label={`Activar ${auto.titulo}`}>
            Activar
          </Boton>
          <Boton variante="claro" onClick={onProbar} aria-label={`Probar ${auto.titulo} con datos de ejemplo`}>
            Probar con datos de ejemplo
          </Boton>
        </div>
      </div>
      <ol className="space-y-2.5">
        {[auto.cuando, ...auto.entonces].map((paso, i) => (
          <li key={paso} className="rounded-2xl bg-tarjeta px-5 py-3.5">
            {i < 2 && <span className="block text-sm text-texto-2">{i === 0 ? "Cuando" : "Entonces"}</span>}
            <span className="font-semibold">{paso}</span>
          </li>
        ))}
      </ol>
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
          <p className="flex min-h-11 items-center gap-2 text-sm font-semibold text-exito">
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
