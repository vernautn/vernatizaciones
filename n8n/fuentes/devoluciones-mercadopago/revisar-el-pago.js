// @incluir planillas
// @incluir mercadopago
// Revisa el pago antes de mostrarlo o devolverlo (la web también lo revisa):
// tiene que ser un cobro de esta cuenta, estar aprobado, y el monto no puede
// pasar lo que queda por devolver. «Leer el pago» sigue aunque falle: el
// error queda en el item.
const pide = $('Qué pide la web').first().json;
const cuenta = String($('Datos de la configuración').first().json.cuenta ?? '');
const p = $input.first().json;
const ESTADOS = {
  pending: 'pendiente',
  in_process: 'en revisión',
  rejected: 'rechazado',
  cancelled: 'cancelado',
  refunded: 'devuelto',
  charged_back: 'con contracargo',
  in_mediation: 'en reclamo',
};
const no = (motivo, pago) => [{ json: { devolver: false, respuesta: { ok: false, motivo, ...(pago ? { pago } : {}) } } }];
const NO_ESTA = 'No encontramos ese pago en tu cuenta de Mercado Pago. Revisá el número de operación.';

if (p.error || !p.id) return no(NO_ESTA);
// Solo los cobros de esta cuenta (sin decir de quién es si no es suyo).
if (!cuenta || String(p.collector_id ?? '') !== cuenta) return no(NO_ESTA);

const redondo = (n) => Math.round(n * 100) / 100;
const monto = Number(p.transaction_amount) || 0;
const devuelto = Number(p.transaction_amount_refunded) || 0;
const devolvible = redondo(monto - devuelto);
const { fecha, hora } = enArgentina(p.date_approved || p.date_created);
const pago = {
  id: String(p.id),
  estado: p.status,
  monto,
  devuelto,
  devolvible: p.status === 'approved' ? Math.max(devolvible, 0) : 0,
  cliente:
    [p.payer?.first_name, p.payer?.last_name].map(texto).filter(Boolean).join(' ') ||
    texto(p.card?.cardholder?.name) ||
    texto(p.payer?.email),
  mail: texto(p.payer?.email),
  fecha: `${fechaTexto(fecha)} ${hora}`,
  medio: medioDePago(p.payment_type_id, Number(p.installments) || 1),
  descripcion: texto(p.description),
};

if (p.status !== 'approved' || pago.devolvible <= 0) {
  const motivo =
    p.status === 'refunded' || (p.status === 'approved' && devuelto > 0)
      ? 'Ese pago ya se devolvió entero.'
      : `Ese pago no se puede devolver: está ${ESTADOS[p.status] ?? p.status}.`;
  return no(motivo, pago);
}
if (pide.accion === 'ver') return [{ json: { devolver: false, respuesta: { ok: true, pago } } }];

if (!pide.clave) return no('Falta el pedido de devolución.', pago);
if (!(pide.monto > 0) || pide.monto > pago.devolvible) {
  return no(`De este pago se puede devolver hasta ${pesos(pago.devolvible)}.`, pago);
}
return [{ json: { devolver: true, pago: pago.id, monto: pide.monto, clave: pide.clave, resumen: pago } }];
