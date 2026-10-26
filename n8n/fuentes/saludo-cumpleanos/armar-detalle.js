// @incluir planillas
// Lo que se anota en el Historial.
const plan = $('A quiénes escribirles').first().json;
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const lista = (personas) => personas.slice(0, 10).join(', ') + (personas.length > 10 ? ` y ${personas.length - 10} más` : '');

let detalle;
if (!r) {
  detalle = `Revisamos ${plural(plan.revisados, 'cliente', 'clientes')}: hoy no cumple años ninguno.`;
} else {
  detalle = r.enviados.length
    ? `Saludamos por su cumpleaños a ${lista(r.enviados.map((m) => m.nombre))}.`
    : 'No pudimos mandar ningún saludo de cumpleaños.';
  if (r.fallidos.length) detalle += ` No pudimos escribirle a ${lista(r.fallidos.map((m) => m.nombre))}: lo volvemos a intentar.`;
}
if (plan.sinMail.length) {
  detalle += ` ${lista(plan.sinMail)} ${plan.sinMail.length === 1 ? 'cumple' : 'cumplen'} años hoy pero no ${plan.sinMail.length === 1 ? 'tiene' : 'tienen'} mail en la planilla.`;
}

return [{ json: { resultado: r?.fallidos.length ? 'error' : 'ok', detalle: detalle.slice(0, 1900), claves: r?.claves ?? '' } }];
