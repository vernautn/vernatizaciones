/*
  Fechas escritas como en Argentina (dd/mm/aaaa) ↔ AAAA-MM-DD. El <input type="date">
  muestra el formato del idioma de la computadora (mm/dd/yyyy en una en inglés),
  por eso los campos de fecha usan EntradaFecha con estas funciones.
  Pura, sin imports, para probarla con node --test.
*/

/** AAAA-MM-DD → dd/mm/aaaa ("" si no es una fecha). */
export function aTextoArgentino(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** dd/mm/aaaa (también d/m/aaaa, con - o .) → AAAA-MM-DD, o null si no es una fecha que exista. */
export function deTextoArgentino(texto: string): string | null {
  const m = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\s*$/.exec(texto);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const d = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
}

/**
 * Mientras se escribe: si son solo números, pone las barras solas
 * («10122026» → «10/12/2026»). Si la persona escribe sus propias barras, se respetan.
 */
export function conBarras(texto: string): string {
  if (/[^\d]/.test(texto)) return texto.slice(0, 10);
  const d = texto.slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}
