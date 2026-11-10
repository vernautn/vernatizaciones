// @incluir planillas
// @incluir celdas
// Lo que se anota en el Historial después de los avisos. Las claves se marcan
// solo para los mails que salieron (los otros se reintentan en la próxima vuelta).
const { resumen } = $('Qué avisar').first().json;
const armados = $('Un mail por persona').isExecuted ? $('Un mail por persona').all().map((i) => i.json).filter((m) => !m.nada) : [];
const enviados = $('Mandar los avisos').isExecuted ? $('Mandar los avisos').all().map((i) => i.json) : [];
const salieron = armados.filter((_, i) => enviados[i] && !enviados[i].error);
const fallaron = armados.length - salieron.length;

const partes = [];
partes.push(
  [
    resumen.porAprobar && `${plural(resumen.porAprobar, 'factura espera', 'facturas esperan')} aprobación`,
    resumen.porPagar && `${plural(resumen.porPagar, 'factura está', 'facturas están')} para pagar`,
  ]
    .filter(Boolean)
    .join(' y ') || 'No hay facturas para aprobar ni para pagar en los próximos días',
);
if (salieron.length) partes.push(`Les avisamos a ${enumerar(salieron.map((m) => m.para))}`);
else if (!armados.length && (resumen.porAprobar || resumen.porPagar)) partes.push('Hoy ya les habíamos avisado');
let detalle = `${partes.join('. ')}.`;
if (fallaron) detalle += ` No pudimos mandar ${plural(fallaron, 'aviso', 'avisos')}: lo volvemos a intentar en la próxima vuelta.`;

return [{ json: { resultado: fallaron ? 'error' : 'ok', detalle: detalle.slice(0, 1900), claves: salieron.map((m) => m.claves).join(',') } }];
