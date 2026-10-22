// Los pagos que todavía no se registraron, hasta 20 por vuelta (los demás
// quedan para la próxima, en 5 minutos). Si no hay, termina acá.
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const pagos = $('Pagos encontrados')
  .first()
  .json.pagos.filter((p) => nuevas.has(p.id))
  .slice(0, 20);
return pagos.length > 0 ? [{ json: { pagos } }] : [];
