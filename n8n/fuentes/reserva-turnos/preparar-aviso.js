// El aviso para la empresa, con lo que pasó con el calendario y la confirmación
// (los dos nodos siguen aunque fallen: el turno ya quedó en la planilla).
const r = $('Revisar el turno').first().json;
const t = r.turno;
const calendario = !$('Agendar en tu calendario').first().json.error;
const confirmo = !$('Confirmar al cliente').first().json.error;

const datos = [
  `Día: ${r.fecha}`,
  `Hora: ${t.hora}`,
  t.servicio ? `Servicio: ${t.servicio}` : null,
  `Mail: ${t.mail}`,
  t.telefono ? `Teléfono: ${t.telefono}` : null,
  t.comentario ? `Comentario: ${t.comentario}` : null,
].filter(Boolean);

const texto = [
  `${t.nombre} reservó un turno en tu página de reservas.`,
  '',
  ...datos,
  '',
  calendario
    ? 'Ya está en tu planilla de turnos y en tu Google Calendar.'
    : 'Ya está en tu planilla de turnos, pero no pudimos agregarlo a tu Google Calendar: agendalo a mano.',
  confirmo ? 'Le mandamos la confirmación por mail.' : `No pudimos mandarle la confirmación: avisale vos (${t.mail}).`,
].join('\n');

return [{ json: { calendario, confirmo, asunto: `Turno nuevo: ${t.nombre}, ${r.fecha} a las ${t.hora}`, texto } }];
