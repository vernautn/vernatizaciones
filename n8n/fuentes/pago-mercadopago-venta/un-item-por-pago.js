// Ya se sabe en qué pestaña cargar y qué columnas tiene: una vuelta por cada pago nuevo.
const { pagos } = $('¿Hay pagos nuevos?').first().json;
const { hoja } = $('Elegir la pestaña').first().json;
const encabezados = $input.first().json.values?.[0] ?? [];

return pagos.map((pago) => ({ json: { pago, hoja, encabezados } }));
