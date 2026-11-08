"use client";

import { CircleAlert, CircleCheck, Clock, Pause, TriangleAlert } from "lucide-react";
import { Insignia } from "@/components/ui/insignia";
import { cn } from "@/lib/cn";
import type { Salud } from "@/lib/datos";
import { fechaHora, haceCuanto } from "@/lib/formato";

export type TonoSalud = "marca" | "alerta" | "error" | "neutro";

export interface TextoSalud {
  tono: TonoSalud;
  /** Para la insignia de la tarjeta. */
  corto: string;
  titulo: string;
  detalle?: string;
}

/** Lo que se le dice a la empresa de la salud de una automatización. */
export function textoDeSalud(s: Salud, ahora: number, opciones: { correPorHorario: boolean }): TextoSalud {
  switch (s.nivel) {
    case "pausada":
      return { tono: "neutro", corto: "En pausa", titulo: "En pausa", detalle: "No se ejecuta hasta que la reanudes." };
    case "bien":
      return {
        tono: "marca",
        corto: "Funcionando",
        titulo: "Funciona bien",
        detalle: s.ultima
          ? `Última vuelta ${haceCuanto(s.ultima, ahora)}.`
          : opciones.correPorHorario
            ? "Todavía no le tocó correr."
            : "Corre cuando llega algo.",
      };
    case "problema":
      return s.motivo === "cuenta"
        ? {
            tono: "error",
            corto: "Falta una cuenta",
            titulo: `Necesita tu cuenta de ${s.cuenta}`,
            detalle: "Conectala (o volvé a conectarla) en Conexiones para que vuelva a funcionar.",
          }
        : { tono: "error", corto: "Con error", titulo: `Falló ${haceCuanto(s.fecha, ahora)}`, detalle: s.detalle };
    case "atencion":
      switch (s.motivo) {
        case "pendientes":
          return {
            tono: "alerta",
            corto: "Esperando al motor",
            titulo: s.cantidad === 1 ? "Hay 1 pedido esperando" : `Hay ${s.cantidad} pedidos esperando`,
            detalle:
              "Llegaron cuando el motor de automatizaciones no respondía. Los procesamos apenas vuelva: no tenés que hacer nada.",
          };
        case "reintento":
          return {
            tono: "alerta",
            corto: "Se va a reintentar",
            titulo: "Falló por un problema pasajero",
            detalle:
              Date.parse(s.cuando) <= ahora
                ? "La volvemos a correr sola en unos minutos."
                : `La volvemos a correr sola el ${fechaHora(s.cuando)}.`,
          };
        case "atrasada":
          return {
            tono: "alerta",
            corto: "Atrasada",
            titulo: "Está atrasada",
            detalle: s.ultima
              ? `Corrió por última vez ${haceCuanto(s.ultima, ahora)} y ya tendría que haber vuelto a correr. Puede que el motor haya estado parado.`
              : "Ya tendría que haber corrido y todavía no lo hizo. Puede que el motor haya estado parado.",
          };
        case "cortada":
          return {
            tono: "alerta",
            corto: "Revisar",
            titulo: `La última vuelta se cortó (${haceCuanto(s.fecha, ahora)})`,
            detalle: "No fue un problema de tu configuración. Vuelve a correr en su próximo horario.",
          };
      }
  }
}

const iconos = {
  marca: CircleCheck,
  alerta: TriangleAlert,
  error: CircleAlert,
  neutro: Pause,
} as const;

const colores: Record<TonoSalud, string> = {
  marca: "text-marca",
  alerta: "text-alerta",
  error: "text-error",
  neutro: "text-texto-2",
};

export function InsigniaSalud({ texto }: { texto: TextoSalud }) {
  const Icono = texto.tono === "alerta" && texto.corto === "Se va a reintentar" ? Clock : iconos[texto.tono];
  return (
    <Insignia tono={texto.tono} icono={<Icono aria-hidden className="size-3.5" />}>
      {texto.corto}
    </Insignia>
  );
}

export function IconoSalud({ tono, className }: { tono: TonoSalud; className?: string }) {
  const Icono = iconos[tono];
  return <Icono aria-hidden className={cn("size-5 shrink-0", colores[tono], className)} />;
}
