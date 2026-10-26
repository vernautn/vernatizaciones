// Los pagos encontrados que llegan al monto elegido. Si no hay ninguno,
// termina acá (corre cada 5 minutos: no hace falta anotar nada).
const minimo = Number($('Datos de la configuración').first().json.montoMinimo) || 0;
const pagos = $input.first().json.pagos.filter((p) => p.monto >= minimo);
return pagos.length > 0 ? [{ json: { ids: pagos.map((p) => p.id).join(','), pagos } }] : [];
