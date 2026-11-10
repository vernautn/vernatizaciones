// @incluir planillas
// @incluir celdas
// Lo que se anota en el Historial. Las claves se marcan solo para los mails
// que salieron (los otros se reintentan mañana).
const { revisados, cantidad } = $('Qué vence').first().json;
const armados = $('Un mail por persona').isExecuted ? $('Un mail por persona').all().map((i) => i.json).filter((m) => !m.nada) : [];
const enviados = $('Mandar los avisos').isExecuted ? $('Mandar los avisos').all().map((i) => i.json) : [];
const salieron = armados.filter((_, i) => enviados[i] && !enviados[i].error);
const fallaron = armados.length - salieron.length;

let detalle = `Revisamos ${plural(revisados, 'documento', 'documentos')}`;
if (!cantidad) detalle += ': nada por vencer.';
else if (!armados.length) detalle += `: ${plural(cantidad, 'está', 'están')} por vencer o vencido${cantidad === 1 ? '' : 's'}, y ya lo habíamos avisado.`;
else {
  detalle += `. Les avisamos a ${enumerar(salieron.map((m) => m.para)) || 'nadie'} (${plural(salieron.reduce((s, m) => s + m.cantidad, 0), 'recordatorio', 'recordatorios')}).`;
  if (!salieron.length) detalle = `Revisamos ${plural(revisados, 'documento', 'documentos')}.`;
}
if (fallaron) detalle += ` No pudimos mandar ${plural(fallaron, 'aviso', 'avisos')}: lo volvemos a intentar mañana.`;

return [{ json: { resultado: fallaron ? 'error' : 'ok', detalle: detalle.slice(0, 1900), claves: salieron.map((m) => m.claves).join(',') } }];
