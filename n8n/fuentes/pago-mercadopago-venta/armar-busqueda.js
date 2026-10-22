// Desde cuándo buscar pagos aprobados: los últimos 3 días (así, si el motor
// estuvo parado un rato, se recuperan los que entraron mientras tanto), pero
// nunca desde antes de que se activara la automatización.
const { desde } = $('Datos de la configuración').first().json;
const tresDias = Date.now() - 3 * 86400000;
const inicio = Math.max((Number(desde) || 0) * 1000, tresDias);
return [{ json: { desde: new Date(inicio).toISOString() } }];
