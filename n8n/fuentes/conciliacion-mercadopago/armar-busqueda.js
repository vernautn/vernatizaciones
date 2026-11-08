// Desde cuándo buscar pagos: los últimos 45 días. La conciliación mira los
// últimos 30; los 15 de más sirven para la plata por acreditar (con tarjeta,
// Mercado Pago puede tardar semanas en liberarla).
return [{ json: { desde: new Date(Date.now() - 45 * 86400000).toISOString() } }];
