// Lo que se anota en el Historial.
const aviso = $('Armar el aviso').first().json;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
if (!aviso.revisadas) {
  return [{ json: { resultado: 'ok', detalle: 'No tenés otras automatizaciones funcionando: no hay nada que revisar.' } }];
}
const partes = [];
if (aviso.fallas) partes.push(plural(aviso.fallas, 'falla en las últimas 24 horas', 'fallas en las últimas 24 horas'));
if (aviso.revisar) partes.push(plural(aviso.revisar, 'cosa para revisar', 'cosas para revisar'));
const revisadas = plural(aviso.revisadas, 'automatización', 'automatizaciones');
const detalle = partes.length
  ? `Revisamos ${revisadas}: ${partes.join(' y ')}. Aviso enviado.`
  : `Revisamos ${revisadas}: todo en orden.`;
return [{ json: { resultado: 'ok', detalle } }];
