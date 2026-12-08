"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Panel lateral modal sobre <dialog>: el navegador maneja el foco,
 * la tecla Escape y el fondo. En celular ocupa toda la pantalla.
 */
export function PanelLateral({
  abierto,
  onCerrar,
  titulo,
  subtitulo,
  children,
  pie,
}: {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
  pie?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      className="panel-lateral"
      aria-labelledby={idTitulo}
      onClose={onCerrar}
      onClick={(e) => {
        // Clic en el fondo (fuera del contenido) cierra el panel.
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      {abierto && (
        <div className="flex h-full flex-col">
          <header className="flex items-start gap-3 border-b border-borde px-5 py-4 sm:px-6">
            <div className="flex-1 pt-1">
              {subtitulo && (
                <p className="text-sm font-medium text-texto-2">{subtitulo}</p>
              )}
              <h2 id={idTitulo} className="text-xl font-semibold leading-snug">
                {titulo}
              </h2>
            </div>
            <button
              type="button"
              onClick={onCerrar}
              className="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-control text-texto-2 hover:bg-fondo hover:text-texto"
            >
              <X aria-hidden className="size-5" />
              <span className="sr-only">Cerrar panel</span>
            </button>
          </header>
          <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
          {pie && (
            <footer className="border-t border-borde px-5 py-4 sm:px-6">{pie}</footer>
          )}
        </div>
      )}
    </dialog>
  );
}
