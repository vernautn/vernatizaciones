// Lo que se anota en el Historial.
const plan = $('Qué reponer').first().json;
const destinatarios = String($('Datos de la configuración').first().json.destinatarios ?? '')
  .split(',')
  .filter(Boolean).length;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

let detalle = `${plural(plan.revisados, 'producto revisado', 'productos revisados')}: `;
if (plan.cantidad === 0) {
  detalle += 'no hay nada para reponer.';
} else {
  detalle += `${plan.cantidad} para reponer`;
  if (plan.sinStock > 0) detalle += ` (${plan.sinStock} sin stock)`;
  detalle += `. Aviso enviado a ${plural(destinatarios, 'destinatario', 'destinatarios')}.`;
}
if (plan.vencimientos > 0) detalle += ` ${plan.vencimientos === 1 ? '1 producto vence pronto o ya venció' : `${plan.vencimientos} productos vencen pronto o ya vencieron`}.`;
if (plan.diferencias > 0) detalle += ` ${plural(plan.diferencias, 'diferencia', 'diferencias')} entre lo contado y la planilla.`;
if (plan.cantidad === 0 && (plan.vencimientos > 0 || plan.diferencias > 0)) detalle += ` Aviso enviado a ${plural(destinatarios, 'destinatario', 'destinatarios')}.`;
if (plan.sinMinimo > 0) {
  detalle += ` ${plural(plan.sinMinimo, 'producto no tiene', 'productos no tienen')} el mínimo cargado en la planilla.`;
}

return [{ json: { resultado: 'ok', detalle } }];
