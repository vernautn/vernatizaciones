// @incluir planillas
// @incluir mercadopago
// Los pagos que no se completaron:
// - rechazados de los últimos 3 días (con media hora de margen: el cliente
//   suele reintentar enseguida), agrupados por cliente y compra, y solo si
//   después no pagó igual;
// - pendientes de los últimos 10 días (efectivo o transferencia sin pagar, o
//   en revisión de Mercado Pago).
// Cada uno lleva una clave para avisarte una sola vez y, si corresponde, otra
// para escribirle al cliente una sola vez (a los pendientes, el día antes de
// que venzan). Llega una página de resultados por item. Si no hay ninguno,
// termina acá.
const config = $('Datos de la configuración').first().json;
const cuenta = String(config.cuenta ?? '');
const ahora = Date.now();
const MINUTO = 60000;
const DIA = 86400000;
// Movimientos que no son cobros de una venta.
const NO_SON_VENTAS = new Set(['account_fund', 'cellphone_recharge', 'investment', 'money_exchange']);
const MOTIVOS = {
  cc_rejected_insufficient_amount: 'la tarjeta no tenía saldo suficiente',
  cc_rejected_bad_filled_security_code: 'el código de seguridad estaba mal cargado',
  cc_rejected_bad_filled_date: 'la fecha de vencimiento de la tarjeta estaba mal cargada',
  cc_rejected_bad_filled_card_number: 'el número de la tarjeta estaba mal cargado',
  cc_rejected_bad_filled_other: 'algún dato de la tarjeta estaba mal cargado',
  cc_rejected_call_for_authorize: 'el banco pide autorizar el pago',
  cc_rejected_card_disabled: 'la tarjeta no estaba habilitada',
  cc_rejected_duplicated_payment: 'ya había un pago igual',
  cc_rejected_max_attempts: 'se superó el límite de intentos',
  cc_rejected_invalid_installments: 'la tarjeta no acepta esas cuotas',
  cc_rejected_high_risk: 'Mercado Pago lo rechazó por seguridad',
  cc_rejected_blacklist: 'Mercado Pago lo rechazó por seguridad',
  cc_rejected_card_error: 'la tarjeta lo rechazó',
  cc_rejected_other_reason: 'la tarjeta lo rechazó',
  rejected_by_bank: 'el banco lo rechazó',
  pending_waiting_payment: 'todavía no se pagó (efectivo)',
  pending_waiting_transfer: 'todavía no llegó la transferencia',
  pending_contingency: 'Mercado Pago lo está procesando',
  pending_review_manual: 'Mercado Pago lo está revisando',
  pending_challenge: 'el cliente tiene que confirmarlo con su banco',
};
// Rechazos por seguridad: no se le escribe al cliente (podría no ser quien dice).
const POR_SEGURIDAD = new Set(['cc_rejected_high_risk', 'cc_rejected_blacklist']);

const pagos = new Map();
for (const { json } of $input.all()) {
  for (const p of json.results ?? []) {
    if (!p?.id || pagos.has(String(p.id)) || NO_SON_VENTAS.has(p.operation_type)) continue;
    if (cuenta && String(p.collector_id ?? '') !== cuenta) continue;
    if (cuenta && String(p.payer?.id ?? '') === cuenta) continue;
    pagos.set(String(p.id), p);
  }
}
const lista = [...pagos.values()].sort((a, b) => Date.parse(a.date_created) - Date.parse(b.date_created));

const quien = (p) => texto(p.payer?.id) || normalizar(p.payer?.email) || normalizar(p.card?.cardholder?.name) || `pago${p.id}`;
const queCompro = (p) => texto(p.external_reference) || String(Math.round(Number(p.transaction_amount) || 0));
const nombreDe = (p) =>
  [p.payer?.first_name, p.payer?.last_name].map(texto).filter(Boolean).join(' ') || texto(p.card?.cardholder?.name);
// El mail del cliente, si es válido (a las cuentas de prueba de Mercado Pago no se les escribe).
const mailDe = (p) => {
  const m = texto(p.payer?.email);
  return mailValido(m) && !/@testuser\.com$/i.test(m) ? m : '';
};
const cuando = (iso) => {
  const { fecha, hora } = enArgentina(iso);
  return `${fechaTexto(fecha)} ${hora}`;
};
const completar = (plantilla, valores) => {
  let t = String(plantilla ?? '');
  // Sin link, «…de pago: {link}» queda «…de pago.».
  if (valores.link === '') t = t.replace(/:\s*\{link\}/g, '.').replace(/\{link\}/g, '');
  return t.replace(/\{(\w+)\}/g, (m, k) => (k in valores ? valores[k] : m)).replace(/Hola\s*:/, 'Hola:');
};
const escribir = config.escribirAlCliente === 'si';

const avisos = [];

// Rechazados, agrupados por cliente y compra.
const grupos = new Map();
for (const p of lista) {
  if (p.status !== 'rejected') continue;
  const edad = ahora - Date.parse(p.date_created);
  if (edad < 30 * MINUTO || edad > 3 * DIA) continue;
  const g = `${quien(p)}|${queCompro(p)}`;
  grupos.set(g, [...(grupos.get(g) ?? []), p]);
}
for (const [g, intentos] of grupos) {
  const primero = intentos[0];
  const ultimo = intentos[intentos.length - 1];
  // Si después pagó (o está pagando) lo mismo, se resolvió solo.
  const pagoDespues = lista.some(
    (q) =>
      ['approved', 'pending', 'in_process', 'authorized'].includes(q.status) &&
      quien(q) === quien(primero) &&
      queCompro(q) === queCompro(primero) &&
      Date.parse(q.date_created) >= Date.parse(primero.date_created) - 10 * MINUTO,
  );
  if (pagoDespues) continue;
  const motivo = MOTIVOS[ultimo.status_detail] ?? 'el pago fue rechazado';
  const monto = pesos(Number(ultimo.transaction_amount) || 0);
  const cliente = nombreDe(ultimo);
  const dia = enArgentina(primero.date_created).fecha;
  const para = escribir && !POR_SEGURIDAD.has(ultimo.status_detail) ? mailDe(ultimo) : '';
  avisos.push({
    tipo: 'rechazado',
    clave: clave('rech', g, dia),
    claveCliente: para ? clave('rechcli', g, dia) : '',
    linea:
      `• ${cliente || 'Sin nombre'} (${texto(ultimo.payer?.email) || 'sin mail'}): ${monto}, ${motivo}` +
      `${intentos.length > 1 ? ` (${intentos.length} intentos)` : ''} · ${cuando(ultimo.date_created)} · operación ${ultimo.id}`,
    para,
    nombre: cliente || para,
    asunto: `Tu pago a ${config.empresa} no se pudo completar`,
    texto: completar(config.textoRechazado, { cliente, monto, motivo, link: texto(config.link), empresa: config.empresa }),
  });
}

// Pendientes: el aviso a vos cuando aparecen; al cliente, el día antes de que venzan.
for (const p of lista) {
  if (!['pending', 'in_process', 'authorized'].includes(p.status)) continue;
  if (ahora - Date.parse(p.date_created) > 10 * DIA) continue;
  const monto = pesos(Number(p.transaction_amount) || 0);
  const cliente = nombreDe(p);
  const motivo = MOTIVOS[p.status_detail] ?? (p.status === 'in_process' ? 'Mercado Pago lo está revisando' : 'todavía no se pagó');
  const vence = p.date_of_expiration ? Date.parse(p.date_of_expiration) - ahora : null;
  const recordar = escribir && p.status === 'pending' && vence !== null && vence > 0 && vence <= DIA;
  const para = recordar ? mailDe(p) : '';
  avisos.push({
    tipo: 'pendiente',
    clave: clave('pend', p.id),
    claveCliente: para ? clave('pendrec', p.id) : '',
    linea:
      `• ${cliente || 'Sin nombre'} (${texto(p.payer?.email) || 'sin mail'}): ${monto}, ${motivo}` +
      `${p.date_of_expiration ? `; vence el ${cuando(p.date_of_expiration)}` : ''} · operación ${p.id}`,
    para,
    nombre: cliente || para,
    asunto: `Tu pago a ${config.empresa} todavía está pendiente`,
    texto: completar(config.textoPendiente, {
      cliente,
      monto,
      vence: p.date_of_expiration ? cuando(p.date_of_expiration) : '',
      empresa: config.empresa,
    }),
  });
}

if (!avisos.length) return [];
return [{ json: { avisos, ids: avisos.flatMap((a) => [a.clave, a.claveCliente].filter(Boolean)).join(',') } }];
