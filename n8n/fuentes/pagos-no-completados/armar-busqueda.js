// Desde cuándo buscar: los últimos 10 días (un pago en efectivo puede quedar
// pendiente varios días), pero nunca desde antes de que se activara.
const { desde } = $('Datos de la configuración').first().json;
const inicio = Math.max((Number(desde) || 0) * 1000, Date.now() - 10 * 86400000);
return [{ json: { desde: new Date(inicio).toISOString() } }];
