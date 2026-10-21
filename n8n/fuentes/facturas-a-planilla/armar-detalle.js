// Lo que se anota en el Historial cuando la factura quedó cargada.
const { mensajeId, factura } = $('Armar la fila').item.json;
const numero = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monto = `${factura.moneda === 'ARS' ? '$' : factura.moneda} ${numero.format(factura.monto)}`;

return {
  json: {
    mensajeId,
    resultado: 'ok',
    detalle: `Factura de ${factura.proveedor} por ${monto} cargada en tu planilla y guardada en Drive.`,
  },
};
