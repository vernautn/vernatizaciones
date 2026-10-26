// @incluir planillas
// Lo que se anota en el Historial.
const plan = $('A quiénes escribirles').first().json;
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const lista = (personas) => personas.slice(0, 10).join(', ') + (personas.length > 10 ? ` y ${personas.length - 10} más` : '');
const turno = (m) => (m.hora ? `${m.nombre} (${m.hora})` : m.nombre);
const cuando = `de mañana (${fechaTexto(plan.manana)})`;

let detalle;
if (!r) {
  detalle = plan.turnos
    ? `Hay ${plural(plan.turnos, 'turno', 'turnos')} ${cuando}, pero ninguno para recordar por mail.`
    : `No hay turnos ${cuando} en tu planilla.`;
} else {
  detalle = r.enviados.length
    ? `Recordamos ${plural(r.enviados.length, 'turno', 'turnos')} ${cuando}: ${lista(r.enviados.map(turno))}.`
    : 'No pudimos mandar ningún recordatorio de turno.';
  if (r.fallidos.length) detalle += ` No pudimos escribirle a ${lista(r.fallidos.map(turno))}: lo volvemos a intentar.`;
}
if (plan.sinMail.length) {
  detalle += ` Sin mail en la planilla: ${lista(plan.sinMail)}.`;
}
if (plan.cancelados) detalle += ` ${plural(plan.cancelados, 'turno cancelado', 'turnos cancelados')}: no se recuerdan.`;

return [{ json: { resultado: r?.fallidos.length ? 'error' : 'ok', detalle: detalle.slice(0, 1900), claves: r?.claves ?? '' } }];
