// @incluir planillas
// @incluir celdas
// Todo lo que se anota en la planilla en esta vuelta, en un solo pedido
// (values:batchUpdate): N° y estado de los pedidos nuevos, los estados que no
// llevan aviso y, de los avisos, solo los que salieron (o ya habían salido en
// otra vuelta): «Último aviso» y «Último cambio». Los que fallaron se
// reintentan en la vuelta siguiente. La primera vez, también los títulos de
// las columnas que faltaban.
const plan = $('Qué hacer').first().json;
const r = $('Resultado de los envíos').first().json;
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
const filtro = $('Filtrar los ya avisados');
const nuevas = new Set(filtro.isExecuted ? (filtro.first().json.nuevas ?? []).map(String) : []);
const salieron = new Set(r.enviados.map((m) => m.clave));
const data = [...plan.cambios];
for (const a of plan.avisos) {
  const yaHabiaSalido = filtro.isExecuted && !nuevas.has(a.clave);
  if (!salieron.has(a.clave) && !yaHabiaSalido) continue;
  data.push(celda(plan.hoja, a.fila, plan.columnas.ultimoAviso, a.estado), celda(plan.hoja, a.fila, plan.columnas.ultimoCambio, hoy));
}
const todo = data.length ? [...plan.nuevas, ...data] : [];
return [{ json: { hayQueAnotar: todo.length > 0, cuerpo: { valueInputOption: 'USER_ENTERED', data: todo } } }];
