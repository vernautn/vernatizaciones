// Un mail por reseña negativa que todavía no te avisamos (según la web). Si no
// queda ninguno, un item «nada» (el IF lo saltea).
const j = $('Juntar').first().json;
const config = $('Datos de la configuración').first().json;
const nuevas = new Set(($('Filtrar los ya avisados').first().json.nuevas ?? []).map(String));
const mails = j.avisos.filter((a) => nuevas.has(a.clave)).map((a) => ({ ...a, para: config.destinatarios }));
return mails.length ? mails.map((json) => ({ json })) : [{ json: { nada: true } }];
