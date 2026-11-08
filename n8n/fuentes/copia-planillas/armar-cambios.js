// @incluir planillas
// Los cambios para dejar la copia igual a la planilla, en un solo pedido:
// las mismas pestañas (se agregan las nuevas y se borran las que ya no
// están) y, en cada una, los datos y las fórmulas (updateCells con toda la
// pestaña como rango: lo que sobra de la copia anterior se borra). El formato
// no se copia. La entrada es la respuesta de «Crear o abrir la copia».
const preparadas = $('Preparar la copia').all();
const leidas = $('Leer la planilla').all();
const deGrilla = (s) => (s.properties?.sheetType ?? 'GRID') === 'GRID';
const CAMPOS_GRILLA = 'gridProperties.rowCount,gridProperties.columnCount,gridProperties.frozenRowCount,gridProperties.frozenColumnCount';

return $input.all().map((item, i) => {
  const p = preparadas[i].json;
  if (p.error) return { json: { ...p, requests: [] } };
  const r = item.json;
  if (r.error) {
    const m = typeof r.error === 'string' ? r.error : texto(r.error?.message ?? JSON.stringify(r.error));
    // La copia que teníamos anotada ya no está: se olvida y mañana se crea otra.
    const perdida = Boolean(p.copiaId) && /\b404\b|not found|could not be found/i.test(m);
    const error = perdida
      ? 'La copia anterior ya no existe (¿la borraron?): en la próxima vuelta se crea una nueva.'
      : `No pudimos crear o abrir la copia (${m.slice(0, 150)}).`;
    return { json: { ...p, requests: [], perdida, error } };
  }

  const copiaId = texto(r.spreadsheetId);
  const enCopia = ((r.updatedSpreadsheet ?? r).sheets ?? []).map((s) => s.properties);
  const origen = (leidas[i].json.sheets ?? []).filter(deGrilla);
  const porTitulo = new Map(enCopia.map((h) => [h.title, h]));
  let libre = Math.max(0, ...enCopia.map((h) => h.sheetId)) + 1000;

  const pestanias = [];
  if (p.formato?.locale && p.formato?.timeZone) {
    pestanias.push({ updateSpreadsheetProperties: { properties: p.formato, fields: 'locale,timeZone' } });
  }
  const borrar = [];
  const datos = [];
  for (const s of origen) {
    const { title, gridProperties: g = {} } = s.properties;
    const gridProperties = {
      rowCount: Math.max(g.rowCount ?? 1, 1),
      columnCount: Math.max(g.columnCount ?? 1, 1),
      frozenRowCount: g.frozenRowCount ?? 0,
      frozenColumnCount: g.frozenColumnCount ?? 0,
    };
    const existente = porTitulo.get(title);
    const sheetId = existente ? existente.sheetId : libre++;
    pestanias.push(
      existente
        ? { updateSheetProperties: { properties: { sheetId, gridProperties }, fields: CAMPOS_GRILLA } }
        : { addSheet: { properties: { sheetId, title, gridProperties } } },
    );
    const filas = (s.data?.[0]?.rowData ?? []).map((f) => ({
      values: (f.values ?? []).map((v) => (v.userEnteredValue === undefined ? {} : { userEnteredValue: v.userEnteredValue })),
    }));
    datos.push({ updateCells: { range: { sheetId }, ...(filas.length ? { rows: filas } : {}), fields: 'userEnteredValue' } });
  }
  for (const h of enCopia) {
    if (!origen.some((s) => s.properties.title === h.title)) borrar.push({ deleteSheet: { sheetId: h.sheetId } });
  }
  return { json: { ...p, copiaId, requests: [...pestanias, ...borrar, ...datos] } };
});
