// Cuáles avisos salieron (el nodo de Gmail sigue aunque uno falle). Las claves
// de los que salieron van al Historial; los que fallaron se reintentan en 5 minutos.
const enviados = [];
const fallidos = [];
$input.all().forEach((item, i) => {
  const aviso = $('Un aviso por venta').itemMatching(i).json;
  (item.json.error ? fallidos : enviados).push(aviso);
});
const ventas = (l) => l.map((a) => `${a.monto} de ${a.cliente}`).join(', ');
let detalle = enviados.length
  ? `Te avisamos de ${enviados.length === 1 ? 'una venta grande' : `${enviados.length} ventas grandes`}: ${ventas(enviados)}.`
  : 'No pudimos mandarte el aviso de una venta grande.';
if (fallidos.length) detalle += ` No pudimos avisarte de ${ventas(fallidos)}: lo volvemos a intentar.`;
return [{ json: { resultado: fallidos.length ? 'error' : 'ok', detalle, claves: enviados.map((a) => a.clave).join(',') } }];
