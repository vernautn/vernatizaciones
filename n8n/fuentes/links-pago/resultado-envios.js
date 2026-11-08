// Cuáles salieron y cuáles no (el nodo de Gmail sigue aunque uno falle). Las
// claves de los que salieron van al Historial, así no se repiten; los que
// fallaron se reintentan en la vuelta siguiente.
const enviados = [];
const fallidos = [];
if ($('Mandar los mails').isExecuted) {
  $('Mandar los mails').all().forEach((item, i) => {
    const mail = $('Un mail por cliente').all()[i].json;
    (item.json.error ? fallidos : enviados).push(mail);
  });
}
return [{ json: { enviados, fallidos, claves: enviados.map((m) => m.clave).join(',') } }];
