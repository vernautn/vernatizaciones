// Las ventas que todavía no se cargaron (la web dice cuáles son nuevas), hasta
// 30 por vuelta (las demás quedan para la próxima). Si no hay, termina acá.
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const ventas = $('Ventas encontradas')
  .first()
  .json.ventas.filter((v) => nuevas.has(`mlv-${v.id}`))
  .slice(0, 30);
if (ventas.length === 0) return [];
const config = $('Datos de la configuración').first().json;
return [{ json: { ventas, id: config.planilla } }];
