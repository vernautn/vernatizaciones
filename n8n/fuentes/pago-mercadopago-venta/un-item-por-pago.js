// Ya se sabe en qué pestaña cargar y qué columnas tiene: una vuelta por cada
// pago nuevo. Si la empresa configuró la planilla de pendientes y se pudo
// leer, cada pago lleva también dónde anotar su tarea; si no se pudo, la venta
// se carga igual y el Historial lo cuenta.
const { pagos } = $('¿Hay pagos nuevos?').first().json;
const { hoja } = $('Elegir la pestaña').first().json;
const encabezados = $('Leer los encabezados').first().json.values?.[0] ?? [];

const configurada = Boolean($('Datos de la configuración').first().json.pendientes);
/** La salida «bien» (0) de un paso, o null si no corrió o salió por error. Hay que pedir la salida 0
 * a mano: estos pasos también están conectados acá por su salida de error, y sin el número n8n
 * lee esa (vacía). */
const salidaBien = (paso) => ($(paso).isExecuted ? ($(paso).first(0)?.json ?? null) : null);
const titulos = salidaBien('Leer los títulos de pendientes');
const elegida = salidaBien('Elegir la pestaña de pendientes');
const pendientes =
  titulos && !titulos.error && elegida?.hoja ? { hoja: elegida.hoja, encabezados: titulos.values?.[0] ?? [] } : null;
const pendientesFallo = configurada && !pendientes;

return pagos.map((pago) => ({ json: { pago, hoja, encabezados, pendientes, pendientesFallo } }));
