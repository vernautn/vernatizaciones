// Lo que se anota en el Historial cuando la factura quedó cargada (y, si
// elegiste la planilla de precios, sus productos).
const contexto = $('Armar los precios').item.json;
const { mensajeId, factura, revisar } = contexto;
const numero = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monto = `${factura.moneda === 'ARS' ? '$' : factura.moneda} ${numero.format(factura.monto)}`;

let detalle = `Factura de ${factura.proveedor} por ${monto} (${factura.categoria}) cargada en tu planilla y guardada en Drive.`;
if (revisar) detalle += ` Ojo: tiene el mismo número que ${revisar}, con otro monto. Revisalas.`;
const fallaronLosPrecios = contexto.preciosFallaron || ($prevNode.name === 'Cargar los precios' && Boolean($json.error));
if (fallaronLosPrecios) {
  detalle += ' No pudimos cargar sus productos en tu planilla de precios: revisá el link y que la cuenta de Google conectada pueda editarla.';
} else if (contexto.hayPrecios) {
  detalle += contexto.precios === 1 ? ' Su producto quedó en tu planilla de precios.' : ` Sus ${contexto.precios} productos quedaron en tu planilla de precios.`;
}

return { json: { mensajeId, resultado: 'ok', detalle: detalle.slice(0, 1900) } };
