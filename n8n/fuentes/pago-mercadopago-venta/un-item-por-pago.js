// Ya se sabe en qué pestaña cargar y qué columnas tiene: una vuelta por cada
// pago nuevo. Si la empresa configuró la planilla de pendientes y se pudo
// leer, cada pago lleva también dónde anotar su tarea; si no se pudo, la venta
// se carga igual y el Historial lo cuenta.
const { pagos } = $('¿Hay pagos nuevos?').first().json;
const { hoja } = $('Elegir la pestaña').first().json;
const encabezados = $('Leer los encabezados').first().json.values?.[0] ?? [];

const configurada = Boolean($('Datos de la configuración').first().json.pendientes);
const titulos = $('Leer los títulos de pendientes').isExecuted ? $('Leer los títulos de pendientes').first().json : null;
const pendientes =
  titulos && !titulos.error
    ? { hoja: $('Elegir la pestaña de pendientes').first().json.hoja, encabezados: titulos.values?.[0] ?? [] }
    : null;
const pendientesFallo = configurada && !pendientes;

return pagos.map((pago) => ({ json: { pago, hoja, encabezados, pendientes, pendientesFallo } }));
