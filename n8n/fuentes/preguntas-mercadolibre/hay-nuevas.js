// Las preguntas que todavía no se procesaron (la web dice cuáles son nuevas):
// una por item. Si no hay, termina acá.
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
return $('Preguntas nuevas')
  .first()
  .json.preguntas.filter((p) => nuevas.has(`mlp-${p.id}`))
  .map((json) => ({ json }));
