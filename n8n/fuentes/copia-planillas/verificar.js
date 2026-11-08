// @incluir planillas
// @incluir huella
// Verificación de cada copia: se vuelve a leer y se compara, pestaña por
// pestaña, con la planilla original: cuántas celdas con datos o fórmulas
// tiene y la huella de su contenido (un valor cambiado también se nota).
// Sale un solo item con el resultado para el Historial y las copias para
// guardar en la web (/api/n8n/copias).
const armadas = $('Armar los cambios').all();
const copiadas = $('Copiar los datos').all();
const llena = (v) => v?.userEnteredValue !== undefined && v.userEnteredValue.stringValue !== '';
const deGrilla = (s) => (s.properties?.sheetType ?? 'GRID') === 'GRID';
const mensaje = (e) => (typeof e === 'string' ? e : texto(e?.message ?? JSON.stringify(e))).slice(0, 150);

const resultados = $input.all().map((item, i) => {
  const a = armadas[i].json;
  const base = { planilla_id: a.id, copia_id: a.copiaId, titulo: a.titulo, celdas: a.celdas, verificada: false, perdida: Boolean(a.perdida) };
  if (a.error) return { ...base, error: a.error };
  if (copiadas[i].json.error) return { ...base, error: `No pudimos copiar los datos (${mensaje(copiadas[i].json.error)}).` };
  if (item.json.error) return { ...base, error: `No pudimos leer la copia para verificarla (${mensaje(item.json.error)}).` };

  const enCopia = {};
  const huellas = {};
  for (const s of (item.json.sheets ?? []).filter(deGrilla)) {
    let n = 0;
    for (const fila of s.data?.[0]?.rowData ?? []) for (const v of fila.values ?? []) if (llena(v)) n++;
    enCopia[s.properties.title] = n;
    huellas[s.properties.title] = huellaDe(s.data?.[0]?.rowData);
  }
  const distintas = [
    ...Object.keys(a.porPestania).filter((t) => enCopia[t] !== a.porPestania[t] || huellas[t] !== a.huellas?.[t]),
    ...Object.keys(enCopia).filter((t) => !(t in a.porPestania)),
  ];
  if (distintas.length) {
    return { ...base, error: `La copia no coincide con la original en ${distintas.map((t) => `«${t}»`).join(', ')}.` };
  }
  return { ...base, verificada: true, error: '' };
});

const bien = resultados.filter((r) => r.verificada);
const mal = resultados.filter((r) => !r.verificada);
const celdas = bien.reduce((s, r) => s + r.celdas, 0);
const nombre = (r) => (r.titulo ? `«${r.titulo}»` : 'Una planilla');
let detalle = mal.length
  ? `Copiamos y verificamos ${bien.length} de ${plural(resultados.length, 'planilla', 'planillas')}. ` +
    mal.map((r) => `${nombre(r)}: ${r.error}`).join(' ')
  : `Copiamos y verificamos ${plural(resultados.length, 'planilla', 'planillas')} (${celdas.toLocaleString('es-AR')} celdas con datos): las copias coinciden con las originales.`;
if (detalle.length > 1900) detalle = `${detalle.slice(0, 1899)}…`;

return [{
  json: {
    resultado: mal.length ? 'error' : 'ok',
    detalle,
    // Las que tienen copia (o la perdieron), para anotarlas en la web.
    copias: JSON.stringify(
      resultados
        .filter((r) => r.copia_id || r.perdida)
        .map(({ planilla_id, copia_id, titulo, celdas, verificada, perdida }) => ({ planilla_id, copia_id, titulo, celdas, verificada, perdida })),
    ),
  },
}];
