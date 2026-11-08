// @incluir planillas
// @incluir mercadopago
// Las novedades de las suscripciones de Mercado Pago: altas, pausas y bajas
// (de /preapproval/search) y cobros rechazados (pagos «recurring_payment» de
// /v1/payments/search). Cada una lleva una clave para avisarte una sola vez
// y, los cobros rechazados, otra para escribirle al suscriptor. Si no hay
// ninguna, termina acá.
const config = $('Datos de la configuración').first().json;
const cuenta = String(config.cuenta ?? '');
const desde = Date.parse($('Armar la búsqueda').first().json.desde);
const MOTIVOS = {
  cc_rejected_insufficient_amount: 'la tarjeta no tenía saldo suficiente',
  cc_rejected_card_disabled: 'la tarjeta no estaba habilitada',
  cc_rejected_call_for_authorize: 'el banco pide autorizar el pago',
  cc_rejected_bad_filled_date: 'la tarjeta está vencida o tiene mal la fecha',
  cc_rejected_high_risk: 'Mercado Pago lo rechazó por seguridad',
};
const mailDe = (m) => (mailValido(m) && !/@testuser\.com$/i.test(texto(m)) ? texto(m) : '');
const cuando = (iso) => {
  const { fecha, hora } = enArgentina(iso);
  return `${fechaTexto(fecha)} ${hora}`;
};
const completar = (plantilla, valores) =>
  String(plantilla ?? '')
    .replace(/\{(\w+)\}/g, (t, k) => (k in valores ? valores[k] : t))
    .replace(/Hola\s*:/, 'Hola:');
const montoDe = (s) => Number(s.auto_recurring?.transaction_amount) || 0;
const cadaCuanto = (s) => {
  const r = s.auto_recurring ?? {};
  const n = Number(r.frequency) || 1;
  const tipo = r.frequency_type === 'days' ? (n === 1 ? 'día' : 'días') : n === 1 ? 'mes' : 'meses';
  return n === 1 ? `por ${tipo}` : `cada ${n} ${tipo}`;
};

const suscripciones = new Map();
for (const { json } of $('Buscar las suscripciones').all()) {
  for (const s of json.results ?? []) {
    if (!s?.id || (cuenta && s.collector_id && String(s.collector_id) !== cuenta)) continue;
    suscripciones.set(String(s.id), s);
  }
}

const novedades = [];
for (const s of suscripciones.values()) {
  const quien = texto(s.payer_email) || 'Un suscriptor';
  const que = `«${texto(s.reason) || 'tu suscripción'}» (${pesos(montoDe(s))} ${cadaCuanto(s)})`;
  if (Date.parse(s.date_created) >= desde && ['authorized', 'pending'].includes(s.status)) {
    novedades.push({ tipo: 'alta', clave: clave('sus-alta', s.id), linea: `• ${quien} se suscribió a ${que}.` });
  }
  if (Date.parse(s.last_modified ?? s.date_created) >= desde && Date.parse(s.last_modified) > Date.parse(s.date_created)) {
    if (s.status === 'cancelled') {
      novedades.push({ tipo: 'baja', clave: clave('sus-baja', s.id), linea: `• ${quien} dio de baja ${que}.` });
    } else if (s.status === 'paused') {
      const dia = enArgentina(s.last_modified).fecha;
      novedades.push({ tipo: 'pausa', clave: clave('sus-pausa', s.id, dia), linea: `• ${quien} pausó ${que}.` });
    }
  }
}

// Cobros rechazados de suscripciones.
const escribir = config.escribirAlCliente === 'si';
const cobros = new Map();
for (const { json } of $('Buscar los cobros rechazados').all()) {
  for (const p of json.results ?? []) {
    if (!p?.id || p.status !== 'rejected' || p.operation_type !== 'recurring_payment') continue;
    if (cuenta && String(p.collector_id ?? '') !== cuenta) continue;
    if (Date.parse(p.date_created) < desde) continue;
    cobros.set(String(p.id), p);
  }
}
for (const p of cobros.values()) {
  const mail = texto(p.payer?.email);
  const motivo = MOTIVOS[p.status_detail] ?? 'el cobro fue rechazado';
  const suscripcion = texto(p.description) || 'tu suscripción';
  const para = escribir ? mailDe(mail) : '';
  novedades.push({
    tipo: 'cobro',
    clave: clave('sus-cobro', p.id),
    claveCliente: para ? clave('sus-cobrocli', p.id) : '',
    linea: `• No se pudo cobrar ${pesos(Number(p.transaction_amount) || 0)} a ${mail || 'un suscriptor'} por «${suscripcion}»: ${motivo} (${cuando(p.date_created)}, operación ${p.id}). Mercado Pago lo vuelve a intentar solo.`,
    para,
    nombre: para,
    asunto: `No pudimos cobrar tu suscripción a ${config.empresa}`,
    texto: completar(config.textoCliente, {
      monto: pesos(Number(p.transaction_amount) || 0),
      suscripcion,
      motivo,
      empresa: config.empresa,
    }),
  });
}

if (!novedades.length) return [];
return [{
  json: {
    novedades,
    ids: novedades.flatMap((n) => [n.clave, n.claveCliente].filter(Boolean)).join(','),
  },
}];
