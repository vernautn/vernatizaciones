// --- Escribir celda por celda en una planilla (n8n/fuentes/ayudas/celdas.js; va después de «planillas») ---
/** La letra de una columna (0 → A, 26 → AA). */
function letra(i) {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
/** Una celda para values:batchUpdate. `hoja` ya va entre comillas (rangoHoja). */
const celda = (hoja, fila, columna, valor) => ({ range: `${hoja}!${letra(columna)}${fila}`, values: [[valor]] });
/** Lo que escribe alguien de afuera (un cliente, la IA, Mercado Pago) nunca queda como fórmula. */
const seguro = (t) => (/^[=+\-@]/.test(String(t ?? '')) ? `'${t}` : String(t ?? ''));
const enumerar = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : (xs[0] ?? ''));
/** Una huella corta de un texto (FNV-1a): para notar si algo cambió (no es seguridad). */
function huellaTexto(t) {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * Las columnas de una planilla en la que se escribe: { col, nuevas }. Si falta
 * una obligatoria ([clave, '«Título»']), un error «vz:» que las nombra. Las
 * agregables que faltan ([clave, 'Título']) se ubican al final y van en
 * `nuevas` ({ columna, titulo }), para escribir su título junto con lo
 * primero que se anote.
 */
function ubicarColumnas(encabezados, alias, { obligatorias = [], agregables = [], planilla }) {
  const col = columnas(encabezados, alias);
  const faltan = obligatorias.filter(([k]) => col[k] === undefined);
  if (faltan.length) {
    throw new Error(
      `vz: A la planilla de ${planilla} le falta ${enumerar(faltan.map(([, t]) => t))}. Usá la planilla modelo o agregá esas columnas.`,
    );
  }
  let siguiente = encabezados.length;
  const nuevas = [];
  for (const [k, titulo] of agregables) {
    if (col[k] === undefined) {
      col[k] = siguiente++;
      nuevas.push({ columna: col[k], titulo });
    }
  }
  return { col, nuevas };
}
// --- Fin de las celdas ---
