// --- Ayudas para planillas leídas enteras (n8n/fuentes/ayudas/grilla.js; va después de «planillas») ---
// Con «Leer las planillas» (comun.mjs) llega cada planilla con todas sus pestañas.

/** Las filas de una pestaña como listas de valores: el número (fechas como número de serie) o el texto. */
function filasDeGrilla(hoja) {
  return (hoja?.data?.[0]?.rowData ?? []).map((fila) =>
    (fila.values ?? []).map((v) => {
      const n = v.effectiveValue?.numberValue;
      return typeof n === 'number' ? n : String(v.formattedValue ?? '').trim();
    }),
  );
}

/** La pestaña de una planilla leída: la del link (#gid=…), la primera cuyo nombre coincide con un patrón, o la primera. */
function hojaDeGrilla(planilla, gid, patrones) {
  const hojas = planilla?.sheets ?? [];
  const propiedades = hojas.map((h) => h.properties ?? {});
  const elegida = elegirHoja(propiedades, gid, patrones);
  return elegida ? hojas[propiedades.indexOf(elegida)] : null;
}
// --- Fin de las ayudas de grilla ---
