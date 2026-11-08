import "server-only";

/*
  Límites en memoria para las páginas públicas (reservas, presupuestos): una
  ventana deslizante por clave (IP, mail…) y una fila por empresa para que
  los pedidos que escriben en la misma planilla vayan de a uno. Alcanza con un
  solo servidor.
*/

const filas = new Map<string, Promise<unknown>>();

/** Corre `tarea` cuando terminaron las anteriores con la misma clave. */
export function deAUna<T>(clave: string, tarea: () => Promise<T>): Promise<T> {
  const anterior = filas.get(clave) ?? Promise.resolve();
  const esta = anterior.catch(() => {}).then(tarea);
  filas.set(clave, esta);
  void esta.finally(() => {
    if (filas.get(clave) === esta) filas.delete(clave);
  });
  return esta;
}

const pedidos = new Map<string, { ventanaMs: number; veces: number[] }>();

/** Si todavía no se pasó de `maximo` pedidos en la ventana (y lo cuenta). */
export function dentroDelLimite(clave: string, maximo: number, ventanaMs: number) {
  const ahora = Date.now();
  const veces = (pedidos.get(clave)?.veces ?? []).filter((t) => ahora - t < ventanaMs);
  const permitido = veces.length < maximo;
  if (permitido) veces.push(ahora);
  pedidos.set(clave, { ventanaMs, veces });
  if (pedidos.size > 10_000) {
    for (const [k, p] of pedidos) if (p.veces.every((t) => ahora - t >= p.ventanaMs)) pedidos.delete(k);
  }
  return permitido;
}
