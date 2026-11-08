// @incluir planillas
// Qué pestañas mirar de cada planilla. Si el link dice la pestaña (#gid=…),
// esa; si no, todas (la automatización elige la suya por el nombre, y acá no
// se adivina). De cada una se lee solo la primera fila (los títulos).
// «Abrir la planilla» sigue aunque falle (continueRegularOutput): el error
// queda en el item. Si Google dejó de dar permiso, se corta acá para que se
// note como cuenta desconectada.
const MAXIMO_PESTANIAS = 20;
const planillas = $('Una por planilla').all();

return $input.all().map((item, i) => {
  const { id, usos } = planillas[i].json;
  const r = item.json;
  if (r.error) {
    const mensaje = typeof r.error === 'string' ? r.error : texto(r.error.message ?? JSON.stringify(r.error));
    if (/needs to be reconnected/.test(mensaje)) throw new Error(mensaje);
    return { json: { id, titulo: '', usos, error: mensaje, rangos: ['A1'] } };
  }
  const hojas = (r.sheets ?? []).map((s) => s.properties);
  const conHojas = usos.map((u) => {
    if (!u.gid) return { ...u, hojas: hojas.slice(0, MAXIMO_PESTANIAS).map((h) => h.title), falta: false };
    const hoja = hojas.find((h) => String(h.sheetId) === String(u.gid));
    return { ...u, hojas: hoja ? [hoja.title] : [], falta: !hoja };
  });
  const rangos = [...new Set(conHojas.flatMap((u) => u.hojas))].map((t) => `${rangoHoja(t)}!1:1`);
  return { json: { id, titulo: texto(r.properties?.title), usos: conHojas, error: '', rangos: rangos.length ? rangos : ['A1'] } };
});
