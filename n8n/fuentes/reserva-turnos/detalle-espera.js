// Lo que queda en el Historial cuando alguien se anota en la lista de espera.
const p = $('Preparar la lista de espera').first().json;
return [{ json: { resultado: 'ok', detalle: p.detalle, claves: '' } }];
