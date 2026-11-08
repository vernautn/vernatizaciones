// Cuáles salieron y cuáles no (el nodo de Gmail sigue aunque uno falle). Las
// claves de los que salieron van al Historial, así no se repiten; los que
// fallaron se reintentan en la vuelta siguiente.
const enviados = [];
const fallidos = [];
$input.all().forEach((item, i) => {
  const mail = $('Un mail por cliente').itemMatching(i).json;
  (item.json.error ? fallidos : enviados).push(mail);
});
return [{ json: { enviados, fallidos, claves: enviados.flatMap((m) => m.claves).join(',') } }];
