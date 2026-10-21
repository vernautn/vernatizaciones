// Cuáles salieron y cuáles no (el nodo de Gmail sigue aunque uno falle).
const enviados = [];
const fallidos = [];
$input.all().forEach((item, i) => {
  const recordatorio = $('Un mail por recordatorio').itemMatching(i).json;
  (item.json.error ? fallidos : enviados).push(recordatorio);
});
return [{ json: { enviados, fallidos } }];
