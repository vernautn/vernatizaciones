// @incluir planillas
// Lo que se anota en el Historial. Las claves de los avisos se marcan solo si
// el mail salió (si no, mañana se vuelven a avisar).
const { resumen, ordenes, presupuesto } = $('Qué revisar').first().json;
const aviso = $('Armar el aviso').isExecuted ? $('Armar el aviso').first().json : { nada: true, claves: '' };
const fallo = (nodo) => $(nodo).isExecuted && Boolean($(nodo).first().json.error);
const errores = [];

const partes = [`Revisamos ${plural(resumen.facturas, 'factura', 'facturas')}.`];
if (resumen.ordenes) {
  partes.push(
    resumen.ordenes.vinculadas
      ? `${plural(resumen.ordenes.vinculadas, 'factura quedó anotada', 'facturas quedaron anotadas')} en su orden de compra.`
      : 'No había facturas nuevas para comparar con las órdenes de compra.',
  );
  if (ordenes.hayQueAnotar && fallo('Anotar en las órdenes')) {
    errores.push('No pudimos anotar las facturas en tu planilla de órdenes de compra: revisá que la cuenta de Google conectada pueda editarla.');
  }
}
if (resumen.precios) partes.push(`Comparamos los precios de ${plural(resumen.precios.productos, 'producto', 'productos')}.`);
if (resumen.presupuesto) {
  partes.push(`Presupuesto del mes al día (${plural(resumen.presupuesto.lineas, 'línea', 'líneas')}).`);
  if (resumen.presupuesto.sinPresupuesto) partes.push(`Hay ${pesos(resumen.presupuesto.sinPresupuesto)} de gastos del mes en categorías sin presupuesto.`);
  if (presupuesto.hayQueAnotar && fallo('Anotar en el presupuesto')) {
    errores.push('No pudimos actualizar tu planilla de presupuesto: revisá que la cuenta de Google conectada pueda editarla.');
  }
}

let claves = '';
if (!aviso.nada) {
  if (fallo('Avisarte')) {
    errores.push(`No pudimos mandarte el aviso con ${plural(aviso.cantidad, 'cosa', 'cosas')} para revisar: lo volvemos a intentar mañana.`);
  } else {
    partes.push(`Te avisamos ${plural(aviso.cantidad, 'cosa', 'cosas')} para revisar.`);
    claves = aviso.claves;
  }
} else {
  partes.push('Nada nuevo para revisar.');
}

return [{ json: { resultado: errores.length ? 'error' : 'ok', detalle: [...partes, ...errores].join(' ').slice(0, 1900), claves } }];
