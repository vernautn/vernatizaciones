// @incluir planillas
// @incluir mercadopago
// Lo que hay que revisar en los pagos de Mercado Pago. Cada cosa lleva una
// clave para avisarte una sola vez. Si no hay nada, termina acá.
// - Pagos duplicados: el mismo cliente pagó el mismo monto dos veces, por la
//   misma compra (misma referencia) o, sin referencia, con menos de una hora
//   de diferencia.
// - Contracargos y reclamos: el cliente desconoció el pago con su tarjeta o
//   abrió un reclamo en Mercado Pago.
// - Señales de posible fraude (para revisar, no son una certeza): un pago
//   aprobado después de varios intentos rechazados; varios rechazos de
//   Mercado Pago por seguridad; el mismo cliente pagando con 3 tarjetas o más
//   en un día.
const config = $('Datos de la configuración').first().json;
const cuenta = String(config.cuenta ?? '');
const intentosMinimos = Math.max(Number(config.intentos) || 3, 2);
const HORA = 3600000;
const DIA = 24 * HORA;
const NO_SON_VENTAS = new Set(['account_fund', 'cellphone_recharge', 'investment', 'money_exchange']);
const POR_SEGURIDAD = new Set(['cc_rejected_high_risk', 'cc_rejected_blacklist']);

function juntar(nodo) {
  const pagos = new Map();
  for (const { json } of $(nodo).all()) {
    for (const p of json.results ?? []) {
      if (!p?.id || NO_SON_VENTAS.has(p.operation_type)) continue;
      if (cuenta && String(p.collector_id ?? '') !== cuenta) continue;
      if (cuenta && String(p.payer?.id ?? '') === cuenta) continue;
      pagos.set(String(p.id), p);
    }
  }
  return pagos;
}
const recientes = [...juntar('Buscar los pagos').values()].sort((a, b) => Date.parse(a.date_created) - Date.parse(b.date_created));
const reclamos = new Map([...juntar('Buscar los contracargos'), ...juntar('Buscar los reclamos')]);
for (const p of recientes) if (['charged_back', 'in_mediation'].includes(p.status)) reclamos.set(String(p.id), p);

const quien = (p) => texto(p.payer?.id) || normalizar(p.payer?.email) || normalizar(p.card?.cardholder?.name) || '';
const nombreDe = (p) =>
  [p.payer?.first_name, p.payer?.last_name].map(texto).filter(Boolean).join(' ') ||
  texto(p.card?.cardholder?.name) ||
  texto(p.payer?.email) ||
  'sin nombre';
const monto = (p) => Number(p.transaction_amount) || 0;
const cuando = (iso) => {
  const { fecha, hora } = enArgentina(iso);
  return `${fechaTexto(fecha).slice(0, 5)} ${hora}`;
};
const tarjeta = (p) => (p.card?.last_four_digits ? `${texto(p.card.first_six_digits)}…${texto(p.card.last_four_digits)}` : '');

const avisos = [];

// Duplicados.
const aprobados = recientes.filter((p) => p.status === 'approved');
const vistos = new Set();
for (const p of aprobados) {
  if (vistos.has(String(p.id)) || !quien(p)) continue;
  const ref = texto(p.external_reference);
  const iguales = aprobados.filter(
    (q) =>
      quien(q) === quien(p) &&
      monto(q) === monto(p) &&
      (ref ? texto(q.external_reference) === ref : !texto(q.external_reference) && Math.abs(Date.parse(q.date_created) - Date.parse(p.date_created)) <= HORA),
  );
  if (iguales.length < 2) continue;
  for (const q of iguales) vistos.add(String(q.id));
  const ids = iguales.map((q) => String(q.id)).sort();
  avisos.push({
    tipo: 'duplicado',
    clave: clave('dup', ...ids).slice(0, 100),
    linea:
      `• ${nombreDe(p)} pagó ${iguales.length} veces ${pesos(monto(p))}${ref ? ` por la compra ${ref}` : ''}: ` +
      `operaciones ${iguales.map((q) => `${q.id} (${cuando(q.date_created)})`).join(', ')}. Si fue un error, devolvele el pago de más.`,
  });
}

// Contracargos y reclamos.
for (const p of reclamos.values()) {
  const contracargo = p.status === 'charged_back';
  avisos.push({
    tipo: contracargo ? 'contracargo' : 'reclamo',
    clave: clave(contracargo ? 'cb' : 'med', p.id),
    linea: contracargo
      ? `• Contracargo de ${nombreDe(p)} por ${pesos(monto(p))} (operación ${p.id}, del ${cuando(p.date_created)}): el cliente desconoció el pago con su tarjeta. Si tenés cómo probar la venta (factura, comprobante de entrega), cargalo en Mercado Pago.`
      : `• Reclamo de ${nombreDe(p)} por ${pesos(monto(p))} (operación ${p.id}, del ${cuando(p.date_created)}): respondelo en Mercado Pago antes de que venza el plazo.`,
  });
}

// Señales de posible fraude.
for (const p of aprobados) {
  if (!quien(p)) continue;
  const antes = recientes.filter(
    (q) =>
      q.status === 'rejected' &&
      quien(q) === quien(p) &&
      Date.parse(q.date_created) < Date.parse(p.date_created) &&
      Date.parse(p.date_created) - Date.parse(q.date_created) <= 2 * HORA,
  );
  if (antes.length >= intentosMinimos) {
    const tarjetas = new Set([...antes, p].map(tarjeta).filter(Boolean));
    avisos.push({
      tipo: 'fraude',
      clave: clave('fr-int', p.id),
      linea:
        `• ${nombreDe(p)} pagó ${pesos(monto(p))} (operación ${p.id}, ${cuando(p.date_created)}) después de ${antes.length} intentos rechazados` +
        `${tarjetas.size > 1 ? ` con ${tarjetas.size} tarjetas distintas` : ''}. Antes de entregar, confirmá que el cliente sea quien dice.`,
    });
  }
}
const porCliente = new Map();
for (const p of recientes) {
  if (!quien(p) || Date.now() - Date.parse(p.date_created) > DIA) continue;
  porCliente.set(quien(p), [...(porCliente.get(quien(p)) ?? []), p]);
}
for (const [cliente, pagos] of porCliente) {
  const dia = enArgentina(pagos[0].date_created).fecha;
  const seguridad = pagos.filter((p) => p.status === 'rejected' && POR_SEGURIDAD.has(p.status_detail));
  if (seguridad.length >= 2) {
    avisos.push({
      tipo: 'fraude',
      clave: clave('fr-seg', cliente, dia),
      linea: `• Mercado Pago rechazó por seguridad ${seguridad.length} intentos de ${nombreDe(seguridad[0])} en el último día (operaciones ${seguridad.map((p) => p.id).join(', ')}).`,
    });
  }
  const tarjetas = new Set(pagos.map(tarjeta).filter(Boolean));
  if (tarjetas.size >= 3) {
    avisos.push({
      tipo: 'fraude',
      clave: clave('fr-tarj', cliente, dia),
      linea: `• ${nombreDe(pagos[0])} intentó pagar con ${tarjetas.size} tarjetas distintas en el último día.`,
    });
  }
}

if (!avisos.length) return [];
return [{ json: { avisos, ids: avisos.map((a) => a.clave).join(',') } }];
