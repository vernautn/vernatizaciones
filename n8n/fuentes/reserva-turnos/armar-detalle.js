// Lo que queda en el Historial: el turno y, si algo falló, qué hay que hacer a mano.
const r = $('Revisar el turno').first().json;
const t = r.turno;
const { calendario, confirmo } = $('Preparar el aviso').first().json;
const avisado = !$('Avisarte').first().json.error;

let detalle = `Turno reservado: ${t.nombre}, ${r.fecha} a las ${t.hora}${t.servicio ? ` (${t.servicio})` : ''}. `;
detalle += calendario ? 'Anotado en tu planilla y en tu calendario.' : 'Anotado en tu planilla.';
if (!calendario) detalle += ' No pudimos agregarlo a tu Google Calendar: agendalo a mano.';
if (!confirmo) detalle += ` No pudimos mandarle la confirmación a ${t.mail}: avisale vos.`;
if (!avisado) detalle += ' No pudimos mandarte el aviso por mail.';

return [{ json: { resultado: calendario && confirmo && avisado ? 'ok' : 'error', detalle } }];
