// @incluir planillas
// Lo que se anota en el Historial.
const plan = $('A quiénes escribirles').first().json;
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const lista = (personas) => personas.slice(0, 10).join(', ') + (personas.length > 10 ? ` y ${personas.length - 10} más` : '');
const turno = (m) => (m.hora ? `${m.nombre} (${m.hora})` : m.nombre);
const cuando = `de mañana (${fechaTexto(plan.manana)})`;
const enviados = r?.enviados ?? [];
const fallidos = r?.fallidos ?? [];
const recordados = enviados.filter((m) => m.tipo !== 'despues');
const despues = enviados.filter((m) => m.tipo === 'despues');
const recordatorios = plan.candidatos.filter((c) => c.tipo !== 'despues').length;

let detalle;
if (!recordatorios && !recordados.length) {
  detalle = plan.turnos
    ? `Hay ${plural(plan.turnos, 'turno', 'turnos')} ${cuando}, pero ninguno para recordar por mail.`
    : `No hay turnos ${cuando} en tu planilla.`;
} else if (!r) {
  detalle = `Los ${plural(recordatorios, 'turno', 'turnos')} ${cuando} ya tenían su recordatorio.`;
} else {
  detalle = recordados.length
    ? `Recordamos ${plural(recordados.length, 'turno', 'turnos')} ${cuando}: ${lista(recordados.map(turno))}.`
    : recordatorios
      ? 'No pudimos mandar ningún recordatorio de turno.'
      : `No hay turnos ${cuando} para recordar.`;
  if (recordados.length && plan.conLinkDeTurno) detalle += ' Con el link para confirmar, cambiar o cancelar.';
}
if (despues.length) detalle += ` Les escribimos a los que vinieron ayer: ${lista(despues.map(turno))}.`;
if (fallidos.length) detalle += ` No pudimos escribirle a ${lista(fallidos.map(turno))}: lo volvemos a intentar.`;
if (plan.sinMail.length) {
  detalle += ` Sin mail en la planilla: ${lista(plan.sinMail)}.`;
}
if (plan.cancelados) detalle += ` ${plural(plan.cancelados, 'turno cancelado', 'turnos cancelados')}: no se recuerdan.`;

return [{ json: { resultado: fallidos.length ? 'error' : 'ok', detalle: detalle.slice(0, 1900), claves: r?.claves ?? '' } }];
