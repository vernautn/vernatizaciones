"use client";

import { DialogoConfirmar } from "@/components/ui/dialogo-confirmar";
import { tituloDe } from "@/lib/catalogo";
import type { AutomatizacionActiva } from "@/lib/datos";

/** Confirmación para desconectar una cuenta, con las automatizaciones que van a quedar en pausa. */
export function DialogoDesconectar({
  cuenta,
  dependientes,
  ...props
}: {
  cuenta: string;
  abierto: boolean;
  cargando: boolean;
  dependientes: AutomatizacionActiva[];
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  return (
    <DialogoConfirmar titulo={`¿Desconectar tu cuenta de ${cuenta}?`} textoConfirmar="Desconectar" peligro {...props}>
      {dependientes.length > 0 ? (
        <>
          <p>Estas automatizaciones la usan y van a quedar en pausa:</p>
          <ul className="list-disc space-y-1 pl-5 text-texto">
            {dependientes.map((a) => (
              <li key={a.id}>{tituloDe(a.tipo)}</li>
            ))}
          </ul>
          <p>Cuando la vuelvas a conectar, las podés reanudar desde Activas.</p>
        </>
      ) : (
        <p>Ninguna automatización activa la está usando. La podés volver a conectar cuando quieras.</p>
      )}
    </DialogoConfirmar>
  );
}
