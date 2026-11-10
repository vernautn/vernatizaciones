// @incluir planillas
// @incluir celdas
// @incluir gastos
// @incluir comprobantes
// @incluir pagos
// Lo que pidió la web. «ver»: las facturas para la página. «aprobar»,
// «rechazar» y «pagar»: se vuelve a revisar en qué está la factura (puede
// haber cambiado desde que se abrió la página) y se anota en la planilla.
const config = $('Datos de la configuración').first().json;
const pedido = $('Qué pide la web').first().json;
const { hoja } = $('Elegir la pestaña').first().json;
const valores = $('Leer las facturas').first().json.values ?? [];
const hoy = hoyISO();
const montoAprobacion = Math.max(0, Number(config.montoAprobacion) || 0);
const { col, nuevas, facturas } = facturasParaPagar(valores, montoAprobacion, hoy);

const responder = (respuesta, extra = {}) => [{ json: { anotar: false, respuesta, ...extra } }];
if (pedido.accion === 'ver') {
  return responder({
    ok: true,
    empresa: config.empresa ?? '',
    montoAprobacion,
    facturas: facturas.slice(0, 300).map((f) => ({
      clave: f.clave,
      proveedor: f.proveedor,
      comprobante: f.comprobante,
      fecha: f.fecha,
      vencimiento: f.vencimiento,
      monto: f.monto,
      pdf: f.pdf,
      estado: f.estado,
      aprobacion: f.aprobacion,
      pagadaEl: f.pagadaEl,
      medio: f.medio,
      operacion: f.operacion,
      repetidaDe: f.repetidaDe,
    })),
  });
}
if (pedido.accion === 'invalido') return responder({ ok: false, motivo: 'no-corresponde' });

// La factura del pedido: la de esa fila si sigue igual; si se corrieron las filas, la que tenga la misma huella.
const [fila, huella] = pedido.clave.split('-');
const factura = facturas.find((f) => f.fila === Number(fila) && f.huella === huella) ?? facturas.find((f) => f.huella === huella);
if (!factura) return responder({ ok: false, motivo: 'no-existe' });

const ya = { pagada: 'ya-pagada', rechazada: 'ya-rechazada' };
const cuando = new Intl.DateTimeFormat('es-AR', { timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  .format(new Date())
  .replace(',', '');
const cambios = [];
const anotar = (campo, valor) => cambios.push(celda(hoja, factura.fila, col[campo], valor));
let estado;
let detalle;
const cual = `${factura.comprobante ? `${factura.comprobante} de ` : 'la factura de '}${factura.proveedor} por ${pesos(factura.monto)}`;
if (pedido.accion === 'aprobar') {
  if (factura.estado !== 'por-aprobar') {
    return responder({ ok: false, motivo: ya[factura.estado] ?? (factura.aprobacion ? 'ya-aprobada' : 'no-corresponde') });
  }
  anotar('estado', 'Aprobada');
  anotar('aprobacion', seguro(`Aprobada por ${pedido.quien} el ${cuando}`));
  estado = 'aprobada';
  detalle = `${pedido.quien} aprobó el pago de ${cual}.`;
} else if (pedido.accion === 'rechazar') {
  if (factura.estado === 'pagada' || factura.estado === 'rechazada') return responder({ ok: false, motivo: ya[factura.estado] });
  if (factura.estado === 'por-pagar' && !factura.aprobacion && factura.monto < montoAprobacion) return responder({ ok: false, motivo: 'no-corresponde' });
  anotar('estado', 'Rechazada');
  anotar('aprobacion', seguro(`Rechazada por ${pedido.quien} el ${cuando}: ${pedido.motivo}`));
  estado = 'rechazada';
  detalle = `${pedido.quien} rechazó el pago de ${cual}: ${pedido.motivo}`;
} else if (pedido.accion === 'pagar') {
  if (factura.estado === 'por-aprobar') return responder({ ok: false, motivo: 'sin-aprobar' });
  if (factura.estado !== 'por-pagar') return responder({ ok: false, motivo: ya[factura.estado] ?? 'no-corresponde' });
  anotar('estado', 'Pagada');
  anotar('pagadaEl', pedido.fecha);
  if (pedido.medio) anotar('medio', seguro(pedido.medio));
  // El número de operación siempre como texto (si no, Sheets lo toma como número y le saca los ceros).
  if (pedido.operacion) anotar('operacion', `'${pedido.operacion}`);
  estado = 'pagada';
  detalle = `${pedido.quien} anotó el pago de ${cual} (${[`el ${fechaTexto(pedido.fecha)}`, pedido.medio, pedido.operacion && `op. ${pedido.operacion}`].filter(Boolean).join(', ')}).`;
} else {
  return responder({ ok: false, motivo: 'no-corresponde' });
}

return [
  {
    json: {
      anotar: true,
      cuerpo: { valueInputOption: 'USER_ENTERED', data: [...nuevas.map((n) => celda(hoja, 1, n.columna, n.titulo)), ...cambios] },
      respuesta: { ok: true, estado },
      detalle,
    },
  },
];
