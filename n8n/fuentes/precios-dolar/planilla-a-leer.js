// La planilla de precios, para «Leer las planillas» (una sola).
const config = $('Datos de la configuración').first().json;
return [{ json: { id: config.planilla } }];
