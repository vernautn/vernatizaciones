// Arma el mail con lo que hay que revisar. Si no hay nada, cantidad = 0 y no sale.
// La entrada es lo que devuelve /api/n8n/salud (lib/n8n/salud-empresa.ts).
const informe = $input.first().json;
const fallas = informe.fallas ?? [];
const revisar = informe.revisar ?? [];
const masFallas = informe.masFallas ?? 0;
const cantidad = fallas.length + masFallas + revisar.length;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const lineas = [];
if (fallas.length) {
  lineas.push('Fallas de las últimas 24 horas:');
  for (const f of fallas) lineas.push(`• ${f.automatizacion} (${f.cuando}): ${f.texto}`);
  if (masFallas) lineas.push(`• Y ${plural(masFallas, 'falla más', 'fallas más')}: las ves en el Historial.`);
  lineas.push('');
}
if (revisar.length) {
  lineas.push('Para revisar:');
  for (const r of revisar) lineas.push(`• ${r.automatizacion}: ${r.texto}`);
  lineas.push('');
}
lineas.push(`En tu panel está el detalle y qué hacer: ${informe.panel}`);

return [{
  json: {
    cantidad,
    fallas: fallas.length + masFallas,
    revisar: revisar.length,
    revisadas: informe.revisadas ?? 0,
    asunto: `${plural(cantidad, 'cosa para revisar', 'cosas para revisar')} en tus automatizaciones`,
    texto: `Hola:\n\nEsto es lo que encontramos al revisar las automatizaciones de ${informe.empresa}.\n\n${lineas.join('\n')}`,
  },
}];
