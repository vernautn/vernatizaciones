// @incluir planillas
// @incluir huella
// Qué hay que copiar de cada planilla: cuántas celdas con datos o fórmulas
// tiene cada pestaña (para verificar la copia después). «Leer la planilla»
// sigue aunque falle (continueRegularOutput): el error queda en el item. Si
// Google dejó de dar permiso, se corta acá para que se note como cuenta
// desconectada. Las planillas enormes no se copian (el pedido sería demasiado
// grande para Google).
const MAXIMO_CELDAS = 400000;
const planillas = $('Una por planilla').all();
const llena = (v) => v?.userEnteredValue !== undefined && v.userEnteredValue.stringValue !== '';
const deGrilla = (s) => (s.properties?.sheetType ?? 'GRID') === 'GRID';

function mensajeDe(error) {
  const m = typeof error === 'string' ? error : texto(error?.message ?? JSON.stringify(error));
  if (/needs to be reconnected/.test(m)) throw new Error(m);
  return m;
}

return $input.all().map((item, i) => {
  const { id, copiaId } = planillas[i].json;
  const r = item.json;
  if (r.error) {
    return { json: { id, copiaId, titulo: '', celdas: 0, porPestania: {}, error: `No pudimos leerla (${mensajeDe(r.error).slice(0, 150)}).` } };
  }
  const porPestania = {};
  const huellas = {};
  let celdas = 0;
  let todas = 0;
  for (const s of (r.sheets ?? []).filter(deGrilla)) {
    let n = 0;
    for (const fila of s.data?.[0]?.rowData ?? []) {
      for (const v of fila.values ?? []) {
        todas++;
        if (llena(v)) n++;
      }
    }
    porPestania[s.properties.title] = n;
    huellas[s.properties.title] = huellaDe(s.data?.[0]?.rowData);
    celdas += n;
  }
  const titulo = texto(r.properties?.title);
  // El idioma y la zona horaria de la original, para que la copia lea igual fórmulas y fechas.
  const formato = { locale: texto(r.properties?.locale), timeZone: texto(r.properties?.timeZone) };
  if (todas > MAXIMO_CELDAS) {
    return { json: { id, copiaId, titulo, formato, celdas, porPestania, huellas, error: `Es muy grande para copiarla (más de ${MAXIMO_CELDAS.toLocaleString('es-AR')} celdas).` } };
  }
  return { json: { id, copiaId, titulo, formato, celdas, porPestania, huellas, error: '' } };
});
