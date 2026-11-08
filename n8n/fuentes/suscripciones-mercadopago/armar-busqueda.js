// Desde cuándo mirar: los cobros de suscripciones de los últimos 7 días (y
// las altas, pausas y bajas desde entonces), pero nunca desde antes de que se
// activara la automatización.
const { desde } = $('Datos de la configuración').first().json;
const inicio = Math.max((Number(desde) || 0) * 1000, Date.now() - 7 * 86400000);
return [{ json: { desde: new Date(inicio).toISOString() } }];
