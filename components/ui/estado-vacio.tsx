import type { ReactNode } from "react";

export function EstadoVacio({
  icono,
  titulo,
  children,
  accion,
}: {
  icono: ReactNode;
  titulo: string;
  children?: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-tarjeta border border-dashed border-borde bg-tarjeta px-6 py-12 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-marca-suave text-marca">
        {icono}
      </div>
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {children && (
        <p className="mt-1 max-w-md text-sm text-texto-2">{children}</p>
      )}
      {accion && <div className="mt-5">{accion}</div>}
    </div>
  );
}
