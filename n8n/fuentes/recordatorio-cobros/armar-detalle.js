// Lo que se anota en el Historial.
const plan = $('Qué recordar').first().json;
const r = $('Anotar y avisar').first().json;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const revisadas = plural(plan.revisadas, 'factura sin pagar revisada', 'facturas sin pagar revisadas');
let detalle;
if (r.enviados + r.fallidos + r.impagas === 0) {
  detalle = `${revisadas}: hoy no había que recordar nada.`;
} else {
  detalle = `${revisadas}. ${plural(r.enviados, 'recordatorio enviado', 'recordatorios enviados')}`;
  if (r.impagas > 0) detalle += ` y ${plural(r.impagas, 'aviso de factura impaga', 'avisos de factura impaga')}`;
  detalle += '.';
}
if (r.fallidos > 0) {
  detalle += ` No pudimos mandar ${plural(r.fallidos, 'recordatorio', 'recordatorios')}: mañana lo volvemos a intentar.`;
}
if (plan.sinMail > 0) {
  detalle += ` ${plural(plan.sinMail, 'factura no tiene', 'facturas no tienen')} el mail del cliente en la planilla.`;
}

return [{ json: { resultado: r.fallidos > 0 ? 'error' : 'ok', detalle } }];
