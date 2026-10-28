"use client";

import { ExternalLink } from "lucide-react";
import { clasesBoton } from "@/components/ui/boton";
import { BotonCopiar, urlPublica } from "./formulario-web";

/** El link de la página de reservas («Reserva de turnos») y el código para meterla en una web. */
export function LinkReservas({ token }: { token: string }) {
  const url = urlPublica(`/reservar/${token}`);
  const codigo = `<iframe src="${url}" title="Reservá tu turno" style="width:100%;min-height:900px;border:0"></iframe>`;
  return (
    <div className="space-y-5 text-sm">
      <div className="space-y-2">
        <p className="font-semibold">Compartí este link</p>
        <p className="text-texto-2">
          Ponelo en tu Instagram, en tu WhatsApp o mandáselo a quien te pida un turno. Ahí tus clientes ven los
          horarios libres y reservan solos.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="block min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-control border border-borde bg-fondo px-3 py-2.5 text-xs">
            {url}
          </code>
          <div className="flex gap-2">
            <BotonCopiar texto={url} etiqueta="Copiar link" />
            <a href={url} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
              <ExternalLink aria-hidden className="size-4" />
              Abrir
            </a>
          </div>
        </div>
      </div>
      <div className="space-y-2">
        <p className="font-semibold">Para tu web</p>
        <p className="text-texto-2">Pegá este código en tu web para que se pueda reservar sin salir de ella.</p>
        <pre className="max-h-56 overflow-auto rounded-control border border-borde bg-fondo p-3 text-xs leading-relaxed">
          <code>{codigo}</code>
        </pre>
        <BotonCopiar texto={codigo} etiqueta="Copiar código" />
      </div>
    </div>
  );
}
