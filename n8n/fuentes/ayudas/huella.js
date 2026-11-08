// --- Huella del contenido de una pestaña (n8n/fuentes/ayudas/huella.js) ---
/**
 * Un resumen corto de los datos y las fórmulas de una pestaña (rowData de la
 * API de Sheets, con userEnteredValue). Dos pestañas con el mismo contenido
 * dan la misma huella aunque una traiga celdas o filas vacías de más al final.
 * FNV-1a de 32 bits: alcanza para notar una copia distinta (no es seguridad).
 */
function huellaDe(rowData) {
  const filas = (rowData ?? []).map((f) => {
    const valores = (f.values ?? []).map((v) => (v?.userEnteredValue === undefined ? '' : JSON.stringify(v.userEnteredValue)));
    while (valores.length && valores[valores.length - 1] === '') valores.pop();
    return valores.join('\u0001');
  });
  while (filas.length && filas[filas.length - 1] === '') filas.pop();
  const texto = filas.join('\u0002');
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
// --- Fin de la huella ---
