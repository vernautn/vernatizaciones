// Desde cuándo buscar: los últimos 3 días, pero nunca antes de la activación
// (las ventas viejas no se cargan). Con hora de Argentina, como pide Mercado Libre.
const config = $('Datos de la configuración').first().json;
const activada = Number(config.desde) * 1000;
const desde = new Date(Math.max(Date.now() - 3 * 86400000, activada || 0));
const ar = new Date(desde.getTime() - 3 * 3600000).toISOString().slice(0, 19);
return [{ json: { desde: `${ar}.000-03:00` } }];
