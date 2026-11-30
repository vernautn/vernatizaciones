"use client";

import { CircleAlert, CircleCheck, ExternalLink } from "lucide-react";
import type { EstadoApp } from "@/lib/datos";
import { haceCuanto } from "@/lib/formato";
import { useAhora } from "@/lib/use-ahora";

/** Las copias que hizo «Copia de seguridad de tus planillas», con su link y cómo salió la verificación. */
export function CopiasDePlanillas({ estado, automatizacionId }: { estado: EstadoApp; automatizacionId: string }) {
  const ahora = useAhora();
  const copias = estado.copias.filter((c) => c.automatizacionId === automatizacionId);

  return (
    <div className="mt-5 space-y-3 border-t border-borde pt-4 text-sm">
      <p className="font-semibold">Tus copias</p>
      {copias.length === 0 ? (
        <p className="text-texto-2">Todavía no hay copias: aparecen acá después de la primera vuelta.</p>
      ) : (
        <ul className="divide-y divide-borde rounded-control border border-borde">
          {copias.map((c) => (
            <li key={c.planillaId} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium">{c.titulo ? `«${c.titulo}»` : "Planilla sin nombre"}</p>
                <p className="flex items-center gap-1.5 text-texto-2">
                  {c.verificada ? (
                    <CircleCheck aria-hidden className="size-4 shrink-0 text-exito" />
                  ) : (
                    <CircleAlert aria-hidden className="size-4 shrink-0 text-alerta" />
                  )}
                  {c.verificada ? "Verificada" : "Sin verificar"} · {c.celdas.toLocaleString("es-AR")} celdas
                  {ahora !== null && ` · ${haceCuanto(c.copiadaEl, ahora)}`}
                </p>
              </div>
              <a
                href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(c.copiaId)}/edit`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold text-marca hover:text-marca-oscuro"
              >
                <ExternalLink aria-hidden className="size-4" />
                Abrir la copia
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="text-texto-2">
        Para recuperar algo de un día anterior, abrí la copia y entrá a Archivo → Historial de versiones.
      </p>
    </div>
  );
}
