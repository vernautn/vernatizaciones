// Lo que sale ahora: una publicación por item. En Instagram no se puede
// publicar sin imagen (esas no van: las cuenta «Resultado»). Si no hay nada,
// un solo item «nada» para que la vuelta siga hasta «Resultado».
const nuevas = new Set(($('Filtrar los ya hechos').first().json.nuevas ?? []).map(String));
const plan = $('Qué publicar').first().json;
const salen = plan.publicar.filter((c) => nuevas.has(c.clave) && (plan.red !== 'instagram' || c.imagen));
return salen.length ? salen.map((json) => ({ json })) : [{ json: { nada: true } }];
