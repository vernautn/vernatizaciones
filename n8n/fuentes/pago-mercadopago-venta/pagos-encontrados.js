// Los pagos aprobados que son ventas (cobros que recibió la cuenta), del más
// viejo al más nuevo. Llega una página de resultados por item. Si no hay
// ninguno, la ejecución termina acá.
const config = $('Datos de la configuración').first().json;
const { desde } = $('Armar la búsqueda').first().json;
const cuenta = String(config.cuenta ?? '');

// Movimientos que no son cobros de una venta.
const NO_SON_VENTAS = new Set(['account_fund', 'cellphone_recharge', 'investment', 'money_exchange']);
const texto = (valor) => String(valor ?? '').trim();
const nombre = (...partes) => partes.map(texto).filter(Boolean).join(' ');

const pagos = new Map();
for (const { json } of $input.all()) {
  for (const p of json.results ?? []) {
    if (!p?.id || p.status !== 'approved' || pagos.has(String(p.id))) continue;
    if (NO_SON_VENTAS.has(p.operation_type)) continue;
    // Solo lo que cobró esta cuenta (no lo que pagó ella) y desde la activación.
    if (cuenta && String(p.collector_id ?? '') !== cuenta) continue;
    if (cuenta && String(p.payer?.id ?? '') === cuenta) continue;
    const aprobado = p.date_approved || p.date_created;
    if (Date.parse(aprobado) < Date.parse(desde)) continue;

    const extra = p.additional_info ?? {};
    pagos.set(String(p.id), {
      id: String(p.id),
      aprobado,
      monto: Number(p.transaction_amount) || 0,
      neto: p.transaction_details?.net_received_amount ?? null,
      moneda: texto(p.currency_id) || 'ARS',
      tipo: texto(p.payment_type_id),
      metodo: texto(p.payment_method_id),
      cuotas: Number(p.installments) || 1,
      descripcion: texto(p.description),
      items: (extra.items ?? []).map((i) => texto(i.title)).filter(Boolean),
      referencia: texto(p.external_reference),
      cliente:
        nombre(p.payer?.first_name, p.payer?.last_name) ||
        nombre(extra.payer?.first_name, extra.payer?.last_name) ||
        texto(p.card?.cardholder?.name),
      mail: texto(p.payer?.email),
    });
  }
}

const lista = [...pagos.values()].sort((a, b) => Date.parse(a.aprobado) - Date.parse(b.aprobado));
return lista.length > 0 ? [{ json: { ids: lista.map((p) => p.id).join(','), pagos: lista } }] : [];
