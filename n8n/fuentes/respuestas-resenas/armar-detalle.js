// @incluir planillas
// Lo que se anota en el Historial (solo si pasó algo o se disparó a mano).
const j = $('Juntar').isExecuted ? $('Juntar').first().json : null;
const planilla = $('Anotar en la planilla');
const fallaPlanilla = planilla.isExecuted && planilla.first().json.error ? String(planilla.first().json.error.message ?? planilla.first().json.error).slice(0, 200) : '';
const enviados = [];
const fallidos = [];
if ($('Mandar los avisos').isExecuted) {
  $('Mandar los avisos')
    .all()
    .forEach((item, i) => {
      const m = $('Avisos').all()[i].json;
      (item.json.error ? fallidos : enviados).push(m);
    });
}
const partes = [];
if (j?.listas.length && !fallaPlanilla) {
  const negativas = j.listas.filter((l) => l.negativa).length;
  partes.push(
    `Respuestas sugeridas para ${plural(j.listas.length, 'reseña', 'reseñas')}${negativas ? ` (${negativas === 1 ? '1 negativa' : `${negativas} negativas`})` : ''}: están en tu planilla para que las revises y las publiques.`,
  );
}
if (enviados.length) partes.push(`Te avisamos de ${enviados.length === 1 ? 'la negativa' : `las ${enviados.length} negativas`} por mail.`);
if (j?.fallaron) partes.push(`La IA no pudo con ${plural(j.fallaron, 'reseña', 'reseñas')}: lo volvemos a intentar.`);
if (fallaPlanilla) partes.push(`No pudimos anotarlo en la planilla (${fallaPlanilla}): lo volvemos a intentar.`);
if (fallidos.length) partes.push(`No pudimos mandarte ${fallidos.length === 1 ? 'un aviso' : `${fallidos.length} avisos`}: lo volvemos a intentar.`);
const aMano = $('Ejecutar ahora').isExecuted;
return [
  {
    json: {
      resultado: fallaPlanilla || j?.fallaron || fallidos.length ? 'error' : 'ok',
      detalle: partes.length ? partes.join(' ') : 'No había reseñas nuevas sin respuesta.',
      claves: enviados.map((m) => m.clave).join(','),
      registrar: partes.length > 0 || aMano,
    },
  },
];
