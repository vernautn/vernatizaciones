// @incluir planillas
// Lo que se anota en el Historial.
const plan = $('A quiénes escribirles').first().json;
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const planilla = $('Anotar los puntos');
const fallaPlanilla = planilla.isExecuted && planilla.first().json.error ? String(planilla.first().json.error.message ?? planilla.first().json.error).slice(0, 200) : '';
const lista = (xs) => xs.slice(0, 10).join(', ') + (xs.length > 10 ? ` y ${xs.length - 10} más` : '');
const partes = [];
if (plan.nuevosClientes || plan.actualizados) {
  partes.push(
    `Puntos al día: ${[plan.nuevosClientes ? plural(plan.nuevosClientes, 'cliente nuevo', 'clientes nuevos') : '', plan.actualizados ? plural(plan.actualizados, 'cliente actualizado', 'clientes actualizados') : ''].filter(Boolean).join(' y ')}.`,
  );
} else {
  partes.push(`Revisamos ${plural(plan.clientes, 'cliente', 'clientes')}: los puntos ya estaban al día.`);
}
if (fallaPlanilla) partes.push(`No pudimos anotarlos en tu planilla (${fallaPlanilla}): lo volvemos a intentar mañana.`);
if (r?.enviados.length) partes.push(`Les avisamos que llegaron al premio a ${lista(r.enviados.map((m) => `${m.nombre} (${m.puntos} puntos)`))}.`);
if (r?.fallidos.length) partes.push(`No pudimos escribirle a ${lista(r.fallidos.map((m) => m.nombre))}: lo volvemos a intentar.`);
return [{ json: { resultado: fallaPlanilla || r?.fallidos.length ? 'error' : 'ok', detalle: partes.join(' ').slice(0, 1900), claves: r?.claves ?? '' } }];
