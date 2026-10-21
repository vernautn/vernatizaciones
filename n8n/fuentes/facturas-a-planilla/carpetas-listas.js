// Ya están las carpetas y se sabe en qué pestaña cargar: una vuelta por cada mail nuevo.
const creada = $('Crear la carpeta del mes').isExecuted;
const mesId = creada
  ? $('Crear la carpeta del mes').first().json.id
  : $('Carpeta Facturas lista').first().json.mesId;
const { mensajes } = $('¿Hay facturas nuevas?').first().json;
const { hoja } = $('Elegir la pestaña').first().json;
const encabezados = $('Leer los encabezados').first().json.values?.[0] ?? [];

return mensajes.map((mensajeId) => ({ json: { mensajeId, mesId, hoja, encabezados } }));
