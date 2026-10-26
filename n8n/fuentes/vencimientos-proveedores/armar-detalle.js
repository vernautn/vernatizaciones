// @incluir planillas
// Lo que se anota en el Historial.
const plan = $('Qué vence').first().json;
const partes = [];
if (plan.hoy) partes.push(`${plan.hoy} ${plan.hoy === 1 ? 'vence' : 'vencen'} hoy`);
if (plan.proximas) partes.push(`${plan.proximas} en los próximos ${plan.diasAntes} días`);
if (plan.vencidas) partes.push(`${plural(plan.vencidas, 'vencida', 'vencidas')} sin pagar`);

const revisadas = plural(plan.revisadas, 'factura', 'facturas');
const detalle = partes.length
  ? `Revisamos ${revisadas}: ${partes.join(', ').replace(/, ([^,]*)$/, ' y $1')}. Aviso enviado.`
  : `Revisamos ${revisadas}: no hay nada por vencer en los próximos ${plan.diasAntes} días.`;

return [{ json: { resultado: 'ok', detalle } }];
