// Lo que se anota en el Historial cuando la venta quedó cargada (con o sin comprobante).
const fila = $('Armar la fila').item.json;
const { pago } = fila;
const mandado = $prevNode.name === 'Mandar el comprobante';
const fallo = mandado && Boolean($json.error);

let detalle =
  `Venta de ${fila.cliente} por ${fila.monto} registrada en tu planilla ` +
  `(${fila.medio}, operación ${pago.id}).`;
if (mandado && !fallo) detalle += ` Comprobante enviado a ${fila.comprobante.para}.`;
if (fallo) detalle += ` No pudimos mandarle el comprobante a ${fila.comprobante.para}: mandáselo a mano.`;
if (fila.sinComprobante === 'sin mail') detalle += ' Mercado Pago no nos pasó el mail del cliente: no le mandamos el comprobante.';
if (fila.sinComprobante === 'cuenta de prueba') detalle += ' Es una cuenta de prueba de Mercado Pago: no le mandamos el comprobante.';

return { json: { clave: pago.id, resultado: fallo ? 'error' : 'ok', detalle: detalle.slice(0, 1900) } };
