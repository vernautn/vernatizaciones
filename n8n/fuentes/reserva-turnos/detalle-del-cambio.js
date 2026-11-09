// @incluir planillas
// Lo que queda en el Historial cuando un cliente confirma, cancela o cambia su
// turno desde el link del mail: qué hizo, qué pasó con tu calendario y los
// mails, y a cuántos de la lista de espera les avisamos (sus claves, para no
// repetir el aviso del mismo horario).
const b = $('Buscar el turno').first().json;
const cal = $('Cambiar tu calendario');
const errorCalendario = cal.isExecuted ? cal.first().json.error : null;
// Si al borrarlo ya no estaba (410: lo borraron a mano, o un reintento después de borrarlo), está bien.
const yaNoEstaba = b.calendario.metodo === 'DELETE' && /\b410\b|deleted/i.test(JSON.stringify(errorCalendario ?? ''));
const calendarioFallo = Boolean(errorCalendario) && !yaNoEstaba;
const enviados = [];
const fallidos = [];
if ($('Mandar los mails del cambio').isExecuted) {
  $('Mandar los mails del cambio').all().forEach((item, i) => {
    const m = $('Mails del cambio').all()[i].json;
    (item.json.error ? fallidos : enviados).push(m);
  });
}
const espera = enviados.filter((m) => m.tipo === 'espera');

let detalle = b.detalle;
if (b.calendario.metodo) {
  detalle += calendarioFallo
    ? ' No pudimos cambiarlo en tu Google Calendar: hacelo a mano.'
    : b.calendario.metodo === 'DELETE'
      ? ' Lo sacamos de tu calendario.'
      : ' Lo cambiamos en tu calendario.';
} else if (b.accion !== 'confirmar') {
  detalle += ' No lo encontramos en tu Google Calendar: revisalo a mano.';
}
if (espera.length) detalle += ` Avisamos a ${plural(espera.length, 'persona', 'personas')} de la lista de espera de ese día.`;
if (fallidos.length) detalle += ` No pudimos mandar ${plural(fallidos.length, 'mail', 'mails')} (${fallidos.map((m) => m.para).join(', ')}).`;

return [
  {
    json: {
      resultado: calendarioFallo || fallidos.length ? 'error' : 'ok',
      detalle: detalle.slice(0, 1900),
      claves: espera.map((m) => m.clave).join(','),
    },
  },
];
