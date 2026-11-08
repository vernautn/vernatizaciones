// --- Estados con aviso al cliente (n8n/fuentes/ayudas/estados.js; va después de «planillas» y «celdas») ---
// Para las planillas en las que la empresa cambia el «Estado» de cada fila
// (pedidos, cambios y devoluciones) y el cliente recibe un aviso por cada
// cambio. «Último aviso» guarda el estado ya avisado: si «Estado» es otro, hay
// un cambio. La primera vez (sin esa columna) y en las filas viejas se anota
// el estado sin avisar: al activarla, a nadie le llegan avisos de estados viejos.

/** El estado de una celda: { clave: [nombres sin mayúsculas ni tildes] } → la clave, '' si está vacía o null si no se entiende. */
function estadoDe(valor, nombres) {
  const t = normalizar(valor);
  if (!t) return '';
  for (const [k, lista] of Object.entries(nombres)) if (lista.includes(t)) return k;
  return null;
}

/**
 * Qué hacer con el cambio de estado de una fila:
 * - 'nada': no cambió (o el estado no se entiende).
 * - 'anotar': anotar el estado nuevo sin avisar (la primera vez, filas de
 *   hace más de `diasViejo` días o estados sin aviso).
 * - 'avisar': mandar el aviso y, si sale, anotar el estado.
 */
function queHacerConElEstado({ estado, ultimo, fecha, primeraVez, hoy, avisa, diasViejo = 30 }) {
  if (estado === null || estado === ultimo) return 'nada';
  if (primeraVez || (fecha && diasEntre(fecha, hoy) > diasViejo)) return 'anotar';
  return avisa ? 'avisar' : 'anotar';
}

/** «Ahora» en Argentina: { hoy: 'AAAA-MM-DD', hora: 0-23 }. */
function ahoraEnArgentina() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return { hoy: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) };
}
// --- Fin de los estados ---
