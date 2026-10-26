// Lo que se anota en el Historial cuando la venta quedó cargada (con o sin comprobante y tarea).
const fila = $('Armar la fila').item.json;
const { pago } = fila;
const mandado = $prevNode.name === 'Mandar el comprobante';
const fallo = mandado && Boolean($json.error);
const tarea = $('Anotar la tarea').isExecuted ? $('Anotar la tarea').item.json : null;
const tareaFallo = fila.pendientesFallo || Boolean(tarea?.error);

let detalle =
  `Venta de ${fila.cliente} por ${fila.monto} registrada en tu planilla ` +
  `(${fila.medio}, operación ${pago.id}).`;
if (mandado && !fallo) detalle += ` Comprobante enviado a ${fila.comprobante.para}.`;
if (fallo) detalle += ` No pudimos mandarle el comprobante a ${fila.comprobante.para}: mandáselo a mano.`;
if (fila.sinComprobante === 'sin mail') detalle += ' Mercado Pago no nos pasó el mail del cliente: no le mandamos el comprobante.';
if (fila.sinComprobante === 'cuenta de prueba') detalle += ' Es una cuenta de prueba de Mercado Pago: no le mandamos el comprobante.';
if (tarea && !tareaFallo) detalle += ' Tarea anotada en tu planilla de pendientes.';
if (tareaFallo) {
  detalle += ' No pudimos anotar la tarea en tu planilla de pendientes: revisá que el link esté bien, que tenga una pestaña «Pendientes» y que la cuenta de Google conectada pueda editarla.';
}

return { json: { clave: pago.id, resultado: fallo || tareaFallo ? 'error' : 'ok', detalle: detalle.slice(0, 1900) } };
