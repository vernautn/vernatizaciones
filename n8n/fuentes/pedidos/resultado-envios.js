// Cuáles salieron y cuáles no (el nodo de Gmail sigue aunque uno falle).
const enviados = [];
const fallidos = [];
if ($('Mandar los mails').isExecuted) {
  $('Mandar los mails').all().forEach((item, i) => {
    const mail = $('Un mail por aviso').all()[i].json;
    (item.json.error ? fallidos : enviados).push(mail);
  });
}
return [{ json: { enviados, fallidos, claves: enviados.map((m) => m.clave).join(',') } }];
