"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Boton } from "./boton";

export function DialogoConfirmar({
  abierto,
  titulo,
  children,
  textoConfirmar,
  peligro,
  cargando,
  onConfirmar,
  onCancelar,
}: {
  abierto: boolean;
  titulo: string;
  children: ReactNode;
  textoConfirmar: string;
  peligro?: boolean;
  cargando?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const idTexto = useId();

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      className="dialogo"
      aria-labelledby={idTitulo}
      aria-describedby={idTexto}
      onClose={onCancelar}
    >
      {abierto && (
        <div className="space-y-4 p-6">
          <h2 id={idTitulo} className="text-xl font-semibold">
            {titulo}
          </h2>
          <div id={idTexto} className="space-y-2 text-sm text-texto-2">
            {children}
          </div>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Boton variante="secundario" onClick={onCancelar} autoFocus>
              Cancelar
            </Boton>
            <Boton
              variante={peligro ? "peligro" : "primario"}
              onClick={onConfirmar}
              cargando={cargando}
            >
              {textoConfirmar}
            </Boton>
          </div>
        </div>
      )}
    </dialog>
  );
}
