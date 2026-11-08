"use client";

import { CircleCheck } from "lucide-react";
import { tituloDe } from "@/lib/catalogo";
import { usoDeCuenta, type Cuenta, type EstadoApp } from "@/lib/datos";
import { enumerar, haceCuanto } from "@/lib/formato";
import { useAhora } from "@/lib/use-ahora";

/**
 * Qué automatizaciones usan la cuenta y cuándo anduvo bien por última vez
 * (control de conexiones, etapa 6b). Solo con la cuenta conectada.
 */
export function UsoDeLaCuenta({ estado, cuenta, conectada }: { estado: EstadoApp; cuenta: Cuenta; conectada: boolean }) {
  const ahora = useAhora();
  const uso = usoDeCuenta(estado, cuenta);
  if (!conectada || uso.funcionando.length + uso.enPausa.length === 0) return null;

  const titulos = (lista: typeof uso.funcionando) => enumerar(lista.map((a) => `«${tituloDe(a.tipo)}»`));
  return (
    <div className="border-t border-borde pt-5">
      <h3 className="text-sm font-semibold">Quién la usa</h3>
      <p className="mt-2 text-sm text-texto-2">
        {uso.funcionando.length > 0
          ? `${uso.funcionando.length === 1 ? "La usa" : "La usan"} ${titulos(uso.funcionando)}.`
          : "Ninguna automatización funcionando la usa ahora."}
        {uso.enPausa.length > 0 &&
          ` ${uso.enPausa.length === 1 ? "Hay 1 en pausa que también la usa" : `Hay ${uso.enPausa.length} en pausa que también la usan`}.`}
      </p>
      {uso.ultimaBien && ahora !== null && (
        <p className="mt-2 flex items-center gap-1.5 text-sm">
          <CircleCheck aria-hidden className="size-4 shrink-0 text-marca" />
          <span>
            Anduvo bien por última vez {haceCuanto(uso.ultimaBien.fecha, ahora)}, con «{tituloDe(uso.ultimaBien.tipo)}».
          </span>
        </p>
      )}
    </div>
  );
}
