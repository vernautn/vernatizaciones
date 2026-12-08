"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { cn } from "@/lib/cn";

type Notificacion = {
  id: number;
  tono: "exito" | "error";
  texto: string;
};

type Notificar = (texto: string, tono?: Notificacion["tono"]) => void;

const Contexto = createContext<Notificar>(() => {});

export function useNotificar() {
  return useContext(Contexto);
}

let siguienteId = 1;

export function ProveedorNotificaciones({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Notificacion[]>([]);

  const cerrar = useCallback((id: number) => {
    setLista((actual) => actual.filter((n) => n.id !== id));
  }, []);

  const notificar = useCallback<Notificar>(
    (texto, tono = "exito") => {
      const id = siguienteId++;
      setLista((actual) => [...actual.slice(-2), { id, tono, texto }]);
      window.setTimeout(() => cerrar(id), 6000);
    },
    [cerrar],
  );

  const valor = useMemo(() => notificar, [notificar]);

  return (
    <Contexto.Provider value={valor}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:left-auto sm:right-6 sm:w-96"
      >
        {lista.map((n) => (
          <div
            key={n.id}
            className={cn(
              "animate-aparecer pointer-events-auto flex w-full items-start gap-3 rounded-tarjeta border bg-tarjeta p-4 text-sm shadow-lg shadow-black/5",
              n.tono === "error" ? "border-error-borde" : "border-marca-borde",
            )}
          >
            {n.tono === "error" ? (
              <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-error" />
            ) : (
              <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-marca" />
            )}
            <p className="flex-1 pt-0.5">{n.texto}</p>
            <button
              type="button"
              onClick={() => cerrar(n.id)}
              className="-m-2 inline-flex size-11 shrink-0 items-center justify-center rounded-control text-texto-2 hover:bg-fondo hover:text-texto"
            >
              <X aria-hidden className="size-4" />
              <span className="sr-only">Cerrar aviso</span>
            </button>
          </div>
        ))}
      </div>
    </Contexto.Provider>
  );
}
