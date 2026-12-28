"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CircleCheck, FlaskConical, LoaderCircle, Pencil, RotateCcw } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Mensaje } from "@/components/ui/mensaje";
import { PanelLateral } from "@/components/ui/panel-lateral";
import { MOTIVO_SIN_META, type AutomatizacionCatalogo } from "@/lib/catalogo";
import { cn } from "@/lib/cn";

const ESPERA_INICIAL = 700;
const DURACION_PASO = 1200;

/**
 * Simulación de una automatización con su evento de ejemplo.
 * Corre entera en el navegador: no toca n8n ni ninguna cuenta.
 * Montalo con una key nueva en cada apertura para que arranque de cero.
 */
export function PanelProbar({
  auto,
  abierto,
  yaActiva,
  deshabilitada = false,
  onCerrar,
  onActivar,
}: {
  auto: AutomatizacionCatalogo | null;
  abierto: boolean;
  yaActiva: boolean;
  /** Hecha pero no se puede activar (hoy: las que usan Meta). */
  deshabilitada?: boolean;
  onCerrar: () => void;
  onActivar: () => void;
}) {
  const [intento, setIntento] = useState(0);
  const [terminada, setTerminada] = useState(false);
  // Estable para que la simulación no se reinicie al re-renderizar.
  const alTerminar = useCallback(() => setTerminada(true), []);

  return (
    <PanelLateral
      abierto={abierto && auto !== null}
      onCerrar={onCerrar}
      subtitulo="Probar automatización"
      titulo={auto?.titulo ?? ""}
      pie={
        auto && (
          <div className="grid gap-2 sm:grid-cols-2">
            <Boton
              variante="secundario"
              disabled={!terminada}
              onClick={() => {
                setTerminada(false);
                setIntento((i) => i + 1);
              }}
              icono={<RotateCcw aria-hidden className="size-4" />}
            >
              Volver a probar
            </Boton>
            {deshabilitada ? (
              <Boton disabled title={MOTIVO_SIN_META}>
                No disponible
              </Boton>
            ) : (
              <Boton onClick={onActivar} icono={yaActiva ? <Pencil aria-hidden className="size-4" /> : undefined}>
                {yaActiva ? "Editar configuración" : "Activar"}
                {!yaActiva && <ArrowRight aria-hidden className="size-4" />}
              </Boton>
            )}
          </div>
        )
      }
    >
      {auto && (
        <Simulacion
          key={`${auto.slug}-${intento}`}
          auto={auto}
          onTerminar={alTerminar}
        />
      )}
    </PanelLateral>
  );
}

function Simulacion({
  auto,
  onTerminar,
}: {
  auto: AutomatizacionCatalogo;
  onTerminar: () => void;
}) {
  const pasos = auto.prueba.pasos;
  // -1: todavía no arrancó · i: corriendo el paso i · pasos.length: terminó
  const [actual, setActual] = useState(-1);
  const listaRef = useRef<HTMLOListElement>(null);
  const finRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const temporizadores = pasos.map((_, i) =>
      window.setTimeout(() => setActual(i), ESPERA_INICIAL + i * DURACION_PASO),
    );
    temporizadores.push(
      window.setTimeout(() => {
        setActual(pasos.length);
        onTerminar();
      }, ESPERA_INICIAL + pasos.length * DURACION_PASO),
    );
    return () => temporizadores.forEach((t) => window.clearTimeout(t));
  }, [pasos, onTerminar]);

  // En pantallas chicas los pasos quedan abajo: acompañamos el paso en curso.
  useEffect(() => {
    if (actual < 0) return;
    const destino =
      actual >= pasos.length ? finRef.current : listaRef.current?.children.item(actual);
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    destino?.scrollIntoView({ block: "nearest", behavior: reducido ? "auto" : "smooth" });
  }, [actual, pasos.length]);

  const terminada = actual >= pasos.length;
  const anuncio =
    actual < 0
      ? ""
      : terminada
        ? "Prueba terminada. Todos los pasos salieron bien."
        : actual > 0
          ? `Paso ${actual} listo: ${pasos[actual - 1].resultado}`
          : `Ejecutando paso 1: ${pasos[0].titulo}`;

  return (
    <div className="space-y-6">
      <Mensaje tono="alerta" titulo="Esto es una simulación">
        Usamos datos de ejemplo para mostrarte cómo funciona. No se manda ningún mail ni se toca
        ninguna planilla.
      </Mensaje>

      <section aria-labelledby="evento-ejemplo">
        <h3 id="evento-ejemplo" className="text-xs font-bold text-texto-2">
          Evento de ejemplo
        </h3>
        <div className="mt-2 rounded-xl border border-borde bg-fondo p-4">
          <p className="font-semibold">{auto.prueba.evento.titulo}</p>
          <p className="mt-0.5 text-sm text-texto-2">{auto.prueba.evento.descripcion}</p>
          <dl className="mt-3 space-y-2 text-sm">
            {auto.prueba.evento.datos.map((d) => (
              <div key={d.etiqueta} className="grid gap-0.5 sm:grid-cols-[8rem_1fr] sm:gap-3">
                <dt className="text-texto-2">{d.etiqueta}</dt>
                <dd className="min-w-0 font-medium wrap-anywhere">{d.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="pasos-prueba">
        <h3 id="pasos-prueba" className="text-xs font-bold text-texto-2">
          Pasos
        </h3>
        <ol ref={listaRef} className="mt-3 space-y-0">
          {pasos.map((paso, i) => {
            const estado = i < actual ? "listo" : i === actual ? "corriendo" : "pendiente";
            return (
              <li key={paso.titulo} className="relative flex gap-3 pb-5 last:pb-0">
                {i < pasos.length - 1 && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute left-[13px] top-8 bottom-1 w-px",
                      estado === "listo" ? "bg-marca-borde" : "bg-borde",
                    )}
                  />
                )}
                <span aria-hidden className="relative z-10 flex size-7 shrink-0 items-center justify-center">
                  {estado === "listo" && <CircleCheck className="size-7 text-exito" strokeWidth={1.75} />}
                  {estado === "corriendo" && (
                    <LoaderCircle className="size-6 animate-spin text-marca" strokeWidth={2} />
                  )}
                  {estado === "pendiente" && (
                    <span className="flex size-7 items-center justify-center rounded-full border border-borde bg-tarjeta text-xs font-bold text-texto-2">
                      {i + 1}
                    </span>
                  )}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className={cn("font-semibold", estado === "pendiente" && "text-texto-2")}>
                    {paso.titulo}
                    <span className="sr-only">
                      {estado === "listo" ? " (listo)" : estado === "corriendo" ? " (en curso)" : " (pendiente)"}
                    </span>
                  </p>
                  {estado === "listo" && (
                    <p className="animate-aparecer mt-1 text-sm text-texto-2">{paso.resultado}</p>
                  )}
                  {estado === "corriendo" && (
                    <p className="mt-1 text-sm text-texto-2">Ejecutando…</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div ref={finRef}>
        {terminada && (
          <Mensaje tono="exito" titulo="Así funcionaría con tus datos">
            Cuando la actives, va a hacer esto mismo cada vez que pase el evento, sin que tengas
            que hacer nada.
          </Mensaje>
        )}
      </div>

      {actual < 0 && (
        <p className="flex items-center gap-2 text-sm text-texto-2">
          <FlaskConical aria-hidden className="size-4" />
          Arrancando la prueba…
        </p>
      )}

      <p className="sr-only" aria-live="polite">
        {anuncio}
      </p>
    </div>
  );
}
