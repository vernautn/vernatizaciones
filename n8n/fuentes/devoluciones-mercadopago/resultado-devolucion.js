// Lo que le contestamos a la web después de pedirle la devolución a Mercado
// Pago. «Devolver el pago» sigue aunque falle: el error queda en el item.
const r = $input.first().json;
const pedido = $('Revisar el pago').first().json;
if (r.error || !r.id) {
  const e = r.error ?? {};
  const detalle = [e.message, e.description].filter((x) => typeof x === 'string' && x).join(' · ');
  return [{ json: { ok: false, motivo: `Mercado Pago no hizo la devolución${detalle ? ` (${detalle.slice(0, 200)})` : ''}.`, pago: pedido.resumen } }];
}
return [{
  json: {
    ok: true,
    devolucion: { id: String(r.id), monto: Number(r.amount) || pedido.monto, estado: String(r.status ?? '') },
    pago: pedido.resumen,
  },
}];
