"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, CircleCheck, History, Plug, Zap } from "lucide-react";
import { IconoAutomatizacion } from "@/components/catalogo/iconos";
import { BotonLink } from "@/components/ui/boton";
import { Mensaje } from "@/components/ui/mensaje";
import { EncabezadoPagina, Seccion, Tarjeta } from "@/components/ui/tarjeta";
import { automatizaciones, ordenarPorRecomendacion, tituloDe } from "@/lib/catalogo";
import { activaDe, cantidadActivas, useEstado } from "@/lib/datos";
import { haceCuanto } from "@/lib/formato";
import { cn } from "@/lib/cn";

const SIETE_DIAS = 7 * 24 * 60 * 60 * 1000;

export function Inicio() {
  const estado = useEstado();
  const activas = cantidadActivas(estado);
  // Se toma al entrar a la pantalla (el render tiene que ser puro).
  const [desde] = useState(() => Date.now() - SIETE_DIAS);
  const recientes = estado.ejecuciones.filter((e) => new Date(e.fecha).getTime() >= desde);
  const conError = recientes.filter((e) => e.resultado === "error").length;
  const sugeridas = ordenarPorRecomendacion(automatizaciones, estado.empresa)
    .filter((a) => !activaDe(estado, a.slug))
    .slice(0, 2);
  const ultimas = estado.ejecuciones.toSorted((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5);

  const indicadores = [
    {
      href: "/activas",
      Icono: Zap,
      etiqueta: "Automatizaciones funcionando",
      valor: String(activas),
      pie: estado.activas.length > activas ? `${estado.activas.length - activas} en pausa` : "Ver Activas",
    },
    {
      href: "/historial",
      Icono: History,
      etiqueta: "Ejecuciones en los últimos 7 días",
      valor: String(recientes.length),
      pie: conError > 0 ? `${conError} con error` : "Todas salieron bien",
      alerta: conError > 0,
    },
    {
      href: "/conexiones",
      Icono: Plug,
      etiqueta: "Cuenta de Google",
      valor: estado.google.conectada ? "Conectada" : "Sin conectar",
      pie: estado.google.conectada ? "Ver Conexiones" : "Conectala para activar",
      alerta: !estado.google.conectada,
    },
  ];

  return (
    <div className="space-y-10">
      <EncabezadoPagina
        titulo={`Hola, ${estado.empresa?.nombre}`}
        descripcion="Este es el resumen de lo que tus automatizaciones están haciendo por vos."
      />

      <ul className="grid gap-4 md:grid-cols-3">
        {indicadores.map(({ href, Icono, etiqueta, valor, pie, alerta }) => (
          <li key={href}>
            <Link
              href={href}
              className="group flex h-full flex-col rounded-tarjeta border border-borde bg-tarjeta p-5 transition-colors hover:border-texto-2/40"
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-texto-2">
                <Icono aria-hidden className="size-4" strokeWidth={2} />
                {etiqueta}
              </span>
              <span className="mt-3 font-titulo text-3xl font-semibold">{valor}</span>
              <span
                className={cn(
                  "mt-auto flex items-center gap-1 pt-3 text-sm font-semibold",
                  alerta ? "text-alerta" : "text-marca",
                )}
              >
                {pie}
                <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </li>
        ))}
      </ul>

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

      {estado.activas.length === 0 ? (
        <Tarjeta className="space-y-5 sm:p-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-semibold">Activá tu primera automatización</h2>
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
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Seccion
            id="ultimas"
            titulo="Últimas ejecuciones"
            acciones={
              <Link href="/historial" className="inline-flex min-h-11 items-center text-sm font-semibold text-marca hover:text-marca-oscuro">
                Ver todo el historial
              </Link>
            }
          >
            {ultimas.length === 0 ? (
              <p className="rounded-tarjeta border border-dashed border-borde bg-tarjeta p-6 text-sm text-texto-2">
                Todavía no se ejecutó ninguna.
              </p>
            ) : (
              <ul className="divide-y divide-borde rounded-tarjeta border border-borde bg-tarjeta">
                {ultimas.map((e) => (
                  <li key={e.id} className="flex gap-3 p-4">
                    {e.resultado === "ok" ? (
                      <CircleCheck aria-label="OK" className="mt-0.5 size-5 shrink-0 text-marca" />
                    ) : (
                      <CircleAlert aria-label="Error" className="mt-0.5 size-5 shrink-0 text-error" />
                    )}
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="flex flex-wrap justify-between gap-x-3">
                        <span className="font-semibold">{tituloDe(e.tipo)}</span>
                        <span className="text-texto-2">{haceCuanto(e.fecha)}</span>
                      </p>
                      <p className="mt-0.5 text-texto-2">{e.detalle}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Seccion>
          {sugeridas.length > 0 && (
            <Seccion id="sugeridas" titulo="Te pueden servir">
              <ListaSugeridas sugeridas={sugeridas} compacta />
            </Seccion>
          )}
        </div>
      )}
    </div>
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
            className="flex h-full gap-3 rounded-tarjeta border border-borde bg-tarjeta p-4 transition-colors hover:border-texto-2/40"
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
