// Lo que se anota en el Historial.
const plan = $('A quiénes escribirles').first().json;
const avisado = $('Avisarte').isExecuted;
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const lista = (personas) => personas.slice(0, 10).join(', ') + (personas.length > 10 ? ` y ${personas.length - 10} más` : '');

let detalle;
if (!plan.nuevos.length) {
  detalle = `Revisamos ${plan.clientes} clientes: esta semana ninguno pasó los ${plan.dias} días sin comprar.`;
} else {
  detalle = `${plan.nuevos.length === 1 ? 'Dejó' : 'Dejaron'} de comprar (más de ${plan.dias} días): ${lista(plan.nuevos)}.`;
  if (avisado) detalle += ' Te mandamos la lista.';
  if (r?.enviados.length) detalle += ` Les escribimos a ${lista(r.enviados.map((m) => m.nombre))}.`;
  if (r?.fallidos.length) detalle += ` No pudimos escribirle a ${lista(r.fallidos.map((m) => m.nombre))}: lo volvemos a intentar.`;
}

return [{ json: { resultado: r?.fallidos.length ? 'error' : 'ok', detalle: detalle.slice(0, 1900), claves: r?.claves ?? '' } }];
