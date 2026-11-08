// Desde cuándo buscar: los pagos de los últimos 3 días (para duplicados y
// señales de fraude) y los contracargos y reclamos de los últimos 30 (llegan
// semanas después del pago). Nunca desde antes de que se activara.
const { desde } = $('Datos de la configuración').first().json;
const activada = (Number(desde) || 0) * 1000;
const DIA = 86400000;
return [{
  json: {
    desde: new Date(Math.max(activada, Date.now() - 3 * DIA)).toISOString(),
    desdeReclamos: new Date(Math.max(activada, Date.now() - 30 * DIA)).toISOString(),
  },
}];
