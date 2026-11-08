// Un pedido a Mercado Pago por cada link para crear (una «preferencia» de
// Checkout Pro): un ítem con el concepto y el monto, la referencia propia
// (para encontrar el pago después) y el vencimiento (pasado ese día, el link
// ya no se puede pagar).
const { generar } = $('Qué hacer').first().json;
return generar.map((g) => ({
  json: {
    ...g,
    cuerpo: {
      items: [{ id: g.ref, title: g.concepto.slice(0, 250), quantity: 1, unit_price: g.monto, currency_id: 'ARS' }],
      external_reference: g.ref,
      ...(g.mail ? { payer: { email: g.mail } } : {}),
      expires: true,
      expiration_date_to: `${g.vence}T23:59:59.000-03:00`,
    },
  },
}));
