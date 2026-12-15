"use client";

import { CircleCheck, FolderOpen } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Boton } from "@/components/ui/boton";
import { idDePlanilla } from "@/lib/catalogo/validacion";
import {
  configActual,
  elegirPlanilla,
  prepararSelector,
  suscribirSelector,
} from "@/lib/google/selector-cliente";

/**
 * Botón «Elegir en Google Drive» de un campo de planilla. La app solo puede
 * abrir las planillas que se eligen acá (permiso drive.file de Google). No se
 * muestra en la demo, sin Google conectado o con el permiso viejo sobre todas
 * las planillas.
 */
export function ElegirPlanilla({
  valor,
  descripcionId,
  onElegida,
}: {
  valor: string;
  /** Id del texto de estado, para sumarlo al aria-describedby del campo. */
  descripcionId: string;
  onElegida: (url: string) => void;
}) {
  const config = useSyncExternalStore(suscribirSelector, configActual, () => null);
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void prepararSelector();
  }, []);

  if (!config?.disponible || config.amplio || !config.email) return null;

  const id = idDePlanilla(valor);
  const elegida = id !== null && Boolean(config.elegidas?.includes(id));

  async function elegir() {
    setError(null);
    setAbriendo(true);
    try {
      const planilla = await elegirPlanilla(id);
      // Si es la misma planilla del link, se deja el link (puede apuntar a una pestaña).
      if (planilla && planilla.id !== id) onElegida(planilla.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos abrir el selector de Google.");
    } finally {
      setAbriendo(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
      <Boton
        type="button"
        variante="secundario"
        cargando={abriendo}
        icono={<FolderOpen aria-hidden className="size-4" />}
        onClick={elegir}
        className="sm:shrink-0"
      >
        {elegida ? "Elegir otra" : "Elegir en Google Drive"}
      </Boton>
      <p id={descripcionId} role={error ? "alert" : undefined} className="text-sm text-texto-2">
        {error ? (
          <span className="text-error">{error}</span>
        ) : elegida ? (
          <span className="inline-flex items-center gap-1.5 text-marca">
            <CircleCheck aria-hidden className="size-4 shrink-0" />
            Ya nos diste acceso a esta planilla.
          </span>
        ) : id ? (
          "Tocá el botón y confirmá esta planilla: solo podemos abrir las que elegís."
        ) : (
          "Elegila desde tu Drive o pegá el link y confirmala: solo podemos abrir las planillas que elegís."
        )}
      </p>
    </div>
  );
}
