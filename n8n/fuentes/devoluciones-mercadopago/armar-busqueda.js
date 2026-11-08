// Desde cuándo buscar devoluciones: los pagos que cambiaron en los últimos 7
// días, pero nunca desde antes de que se activara la automatización.
const { desde } = $('Datos de la configuración').first().json;
const inicio = Math.max((Number(desde) || 0) * 1000, Date.now() - 7 * 86400000);
return [{ json: { desde: new Date(inicio).toISOString() } }];
