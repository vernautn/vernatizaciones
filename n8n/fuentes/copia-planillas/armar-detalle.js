// Lo que se anota en el Historial.
if (!$('Verificar las copias').isExecuted) {
  return [{ json: { resultado: 'ok', detalle: 'Tus automatizaciones no usan planillas: no hay nada que copiar.' } }];
}
const { resultado, detalle } = $('Verificar las copias').first().json;
return [{ json: { resultado, detalle } }];
