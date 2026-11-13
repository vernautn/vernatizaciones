// @incluir planillas
// Las preguntas sin responder de las publicaciones de la cuenta, hechas
// después de activar la automatización (las anteriores no se tocan), de la más
// vieja a la más nueva y hasta 10 por vuelta. Si no hay, termina acá.
const config = $('Datos de la configuración').first().json;
const desde = Number(config.desde) * 1000;
const lista = $input.first().json.questions ?? [];

const preguntas = lista
  .filter((p) => String(p.status ?? '').toUpperCase() === 'UNANSWERED')
  .filter((p) => texto(p.text))
  .filter((p) => !desde || Date.parse(p.date_created) >= desde)
  .sort((a, b) => Date.parse(a.date_created) - Date.parse(b.date_created))
  .slice(0, 10)
  .map((p) => ({ id: String(p.id), publicacion: String(p.item_id ?? ''), texto: texto(p.text).slice(0, 2000), fecha: p.date_created }));

if (preguntas.length === 0) return [];
return [{ json: { preguntas, claves: preguntas.map((p) => `mlp-${p.id}`).join(',') } }];
