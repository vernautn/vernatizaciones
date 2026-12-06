"use client";

import Link from "next/link";
import { ArrowRight, CircleAlert, CircleCheck } from "lucide-react";
import { IconoAutomatizacion } from "@/components/catalogo/iconos";
import { IconoSalud, textoDeSalud, type TextoSalud } from "@/components/monitor/salud";
import { BotonLink } from "@/components/ui/boton";
import { Mensaje } from "@/components/ui/mensaje";
import { Seccion, Tarjeta } from "@/components/ui/tarjeta";
import { automatizaciones, obtenerAutomatizacion, ordenarPorRecomendacion, tituloDe } from "@/lib/catalogo";
import {
  activaDe,
  cantidadActivas,
  saludDeActiva,
  seEjecuta,
  useEstado,
  type AutomatizacionActiva,
  type EstadoApp,
} from "@/lib/datos";
import { fechaLarga, haceCuanto } from "@/lib/formato";
import { cantidadEsperando } from "@/lib/mensajes/bandeja";
import { useAhora } from "@/lib/use-ahora";
import { cn } from "@/lib/cn";

const SIETE_DIAS = 7 * 24 * 60 * 60 * 1000;

export function Inicio() {
  const estado = useEstado();
  const activas = cantidadActivas(estado);
  const ahora = useAhora();
  const recientes =
    ahora === null
      ? []
      : estado.ejecuciones.filter((e) => new Date(e.fecha).getTime() >= ahora - SIETE_DIAS);
  const conError = recientes.filter((e) => e.resultado === "error").length;
  const sugeridas = ordenarPorRecomendacion(automatizaciones, estado.empresa)
    .filter((a) => !activaDe(estado, a.slug))
    .slice(0, 2);
  const ultimas = estado.ejecuciones.toSorted((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5);
  const monitor = ahora === null ? null : saludDeTodas(estado, ahora);

  const funcionando = estado.activas.filter((a) => a.estado === "activa");
  const esperando = ahora === null ? 0 : cantidadEsperando(estado.mensajes, ahora);
  const hoy =
    ahora === null ? null : estado.ejecuciones.filter((e) => fechaLarga(e.fecha) === fechaLarga(new Date(ahora).toISOString()));

  return (
    <div className="space-y-5">
      <section className="cielo-suave relative min-h-56 overflow-hidden rounded-[26px] p-7 sm:p-11">
        <span aria-hidden className="absolute -bottom-32 right-[4%] size-72 rounded-full bg-white/45 max-sm:-bottom-44 max-sm:-right-16" />
        <div className="relative max-w-md">
          <h1 className="text-[clamp(1.75rem,3vw,2.375rem)] font-bold leading-tight">{`Hola, ${estado.empresa?.nombre}`}</h1>
          <p className="mt-3 text-lg">{fraseDeHoy(hoy, activas)}</p>
          <BotonLink href={estado.activas.length > 0 ? "/historial" : "/automatizaciones"} variante="claro" className="mt-5">
            {estado.activas.length > 0 ? "Ver el historial" : "Elegir una"}
          </BotonLink>
        </div>
      </section>

      {!estado.google.conectada && (
        <Mensaje
          tono="alerta"
          titulo="Conectá tu cuenta de Google"
          acciones={
            <BotonLink href="/conexiones" variante="secundario">
              Ir a Conexiones
            </BotonLink>
          }
        >
          La necesitan casi todas las automatizaciones para leer y completar tus planillas.
        </Mensaje>
      )}

      {conError > 0 && (
        <Mensaje
          tono="error"
          titulo={conError === 1 ? "Hubo 1 ejecución con error esta semana" : `Hubo ${conError} ejecuciones con error esta semana`}
          acciones={
            <BotonLink href="/historial?resultado=error" variante="secundario">
              Ver cuáles
            </BotonLink>
          }
        >
          En el detalle te contamos qué pasó y qué podés hacer.
        </Mensaje>
      )}

      {monitor && estado.activas.length > 0 && <Monitor {...monitor} />}

      {estado.activas.length === 0 ? (
        <Tarjeta className="space-y-5 sm:p-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold">Activá tu primera automatización</h2>
            <p className="mt-2 text-texto-2">
              Según lo que nos contaste de {estado.empresa?.nombre}, estas son las que más te pueden
              servir para empezar.
            </p>
          </div>
          <ListaSugeridas sugeridas={sugeridas} />
          <BotonLink href="/automatizaciones">
            Ver todas las automatizaciones
            <ArrowRight aria-hidden className="size-4" />
          </BotonLink>
        </Tarjeta>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Tarjeta>
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <h2 className="text-[22px] font-bold">Lo último que se hizo</h2>
              <Link href="/historial" className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 hover:text-marca-oscuro">
                Ver todo
              </Link>
            </div>
            {ultimas.length === 0 ? (
              <p className="mt-3 text-texto-2">Todavía no se ejecutó ninguna. Cuando trabajen, lo vas a ver acá.</p>
            ) : (
              <ul className="mt-1 divide-y divide-borde">
                {ultimas.map((e) => (
                  <li key={e.id} className="flex gap-3 py-4">
                    {e.resultado === "ok" ? (
                      <CircleCheck aria-label="OK" className="mt-0.5 size-5 shrink-0 text-exito" />
                    ) : (
                      <CircleAlert aria-label="Error" className="mt-0.5 size-5 shrink-0 text-error" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap justify-between gap-x-3">
                        <span className="font-semibold">{tituloDe(e.tipo)}</span>
                        <span className="text-sm text-texto-2">{haceCuanto(e.fecha, ahora ?? undefined)}</span>
                      </p>
                      <p className="mt-0.5 text-texto-2">{e.detalle}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>

          <div className="space-y-5">
            {esperando > 0 && (
              <section className="rounded-tarjeta bg-tinta p-6 text-white">
                <h2 className="text-[22px] font-bold leading-snug">
                  {esperando === 1 ? "Una conversación te espera" : `${esperando} conversaciones te esperan`}
                </h2>
                <p className="mt-2 text-marca-suave">Hace falta que las mire una persona.</p>
                <BotonLink href="/mensajes" className="mt-4 focus-visible:outline-white">
                  Ver los mensajes
                </BotonLink>
              </section>
            )}
            <Tarjeta>
              <h2 className="text-[22px] font-bold">Funcionando</h2>
              {funcionando.length === 0 ? (
                <p className="mt-2 text-texto-2">Están todas en pausa.</p>
              ) : (
                <ul className="mt-2 divide-y divide-borde">
                  {funcionando.slice(0, 6).map((a) => (
                    <li key={a.id} className="flex min-h-12 items-center gap-3 py-2 font-medium leading-snug">
                      <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-exito" />
                      {tituloDe(a.tipo)}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 flex flex-wrap gap-x-5">
                <Link href="/activas" className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 hover:text-marca-oscuro">
                  {funcionando.length > 6 ? `Ver las ${funcionando.length}` : "Ver Activas"}
                </Link>
                <Link href="/automatizaciones" className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 hover:text-marca-oscuro">
                  Sumar otra
                </Link>
              </p>
            </Tarjeta>
            {sugeridas.length > 0 && (
              <Seccion id="sugeridas" titulo="Te pueden servir">
                <ListaSugeridas sugeridas={sugeridas} compacta />
              </Seccion>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Lo que pasó hoy, con los números reales del Historial. */
function fraseDeHoy(hoy: EstadoApp["ejecuciones"] | null, activas: number) {
  if (hoy === null) return "";
  if (activas === 0) return "Todavía no tenés automatizaciones funcionando.";
  if (hoy.length === 0) return "Hoy todavía no hubo nada para hacer.";
  const errores = hoy.filter((e) => e.resultado === "error").length;
  const bien = hoy.length - errores;
  const hechas = bien === 1 ? "Hoy tus automatizaciones trabajaron una vez." : `Hoy tus automatizaciones trabajaron ${bien} veces.`;
  if (errores === 0) return `${hechas} Todo salió bien.`;
  return `${bien > 0 ? `${hechas} ` : ""}${errores === 1 ? "Hubo un error para revisar." : `Hubo ${errores} errores para revisar.`}`;
}

/** Peso para ordenar: primero los errores, después lo que pide atención. */
const PESO: Record<TextoSalud["tono"], number> = { error: 0, alerta: 1, marca: 2, neutro: 3 };

function saludDeTodas(estado: EstadoApp, ahora: number) {
  const todas = estado.activas
    .filter((a) => seEjecuta(a.tipo))
    .map((activa) => ({
      activa,
      texto: textoDeSalud(saludDeActiva(estado, activa, ahora), ahora, {
        correPorHorario: Boolean(obtenerAutomatizacion(activa.tipo)?.frecuencia),
      }),
    }))
    .sort((a, b) => PESO[a.texto.tono] - PESO[b.texto.tono]);
  return {
    aRevisar: todas.filter((s) => s.texto.tono === "error" || s.texto.tono === "alerta"),
    bien: todas.filter((s) => s.texto.tono === "marca").length,
    enPausa: todas.filter((s) => s.texto.tono === "neutro").length,
  };
}

/** Monitor: cómo viene cada automatización (lib/datos/salud.ts). */
function Monitor({
  aRevisar,
  bien,
  enPausa,
}: {
  aRevisar: { activa: AutomatizacionActiva; texto: TextoSalud }[];
  bien: number;
  enPausa: number;
}) {
  const pausa = enPausa === 1 ? "1 está en pausa" : `${enPausa} están en pausa`;
  const resto = [bien > 0 && (bien === 1 ? "1 funciona bien" : `${bien} funcionan bien`), enPausa > 0 && pausa]
    .filter(Boolean)
    .join(" y ");
  return (
    <Seccion
      id="monitor"
      titulo="Cómo vienen tus automatizaciones"
      acciones={
        <Link href="/activas" className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 hover:text-marca-oscuro">
          Ver Activas
        </Link>
      }
    >
      {aRevisar.length === 0 ? (
        <p className="flex gap-3 rounded-tarjeta border border-transparent bg-tarjeta p-4 text-sm">
          <IconoSalud tono={bien > 0 ? "marca" : "neutro"} />
          <span>
            {bien > 0 ? (
              <>
                <span className="font-semibold">Todo en orden.</span>{" "}
                {bien === 1 ? "Tu automatización viene funcionando bien" : `Tus ${bien} automatizaciones vienen funcionando bien`}
                {enPausa > 0 ? ` (y ${pausa}).` : "."}
              </>
            ) : (
              "Todas tus automatizaciones están en pausa."
            )}
          </span>
        </p>
      ) : (
        <ul className="divide-y divide-borde rounded-tarjeta border border-transparent bg-tarjeta">
          {aRevisar.map(({ activa, texto }) => (
            <li key={activa.id} className="flex gap-3 p-4">
              <IconoSalud tono={texto.tono} className="mt-0.5" />
              <div className="min-w-0 flex-1 text-sm">
                <p>
                  <span className="font-semibold">{tituloDe(activa.tipo)}</span>
                  <span className="text-texto-2"> · {texto.titulo}</span>
                </p>
                {texto.detalle && <p className="mt-0.5 text-texto-2">{texto.detalle}</p>}
              </div>
            </li>
          ))}
          {resto && <li className="p-4 text-sm text-texto-2">De las demás, {resto}.</li>}
        </ul>
      )}
    </Seccion>
  );
}

function ListaSugeridas({
  sugeridas,
  compacta,
}: {
  sugeridas: typeof automatizaciones;
  compacta?: boolean;
}) {
  return (
    <ul className={cn("grid gap-3", !compacta && "md:grid-cols-2")}>
      {sugeridas.map((a) => (
        <li key={a.slug}>
          <Link
            href="/automatizaciones"
            className={cn(
              "flex h-full gap-3 rounded-tarjeta border border-transparent p-4 transition-colors hover:border-marca-borde",
              compacta ? "bg-tarjeta" : "bg-fondo",
            )}
          >
            <IconoAutomatizacion nombre={a.icono} />
            <span className="text-sm">
              <span className="block font-semibold">{a.titulo}</span>
              <span className="block text-texto-2">{a.beneficio}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
