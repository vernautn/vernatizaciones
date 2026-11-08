// @incluir planillas
// @incluir mercadopago
// La conciliación de la semana: cruza los cobros de Mercado Pago de los
// últimos 30 días con la planilla de ventas (por el N° de operación, que
// anota «Pago de Mercado Pago → venta registrada»; si la planilla no tiene
// esa columna, por fecha y monto, y el mail lo aclara) y arma el mail:
// - cobros que no están en la planilla;
// - ventas de la planilla que después se devolvieron o tuvieron contracargo;
// - lo que cobraste la última semana (bruto, comisiones y neto);
// - la plata por acreditar (lo que Mercado Pago todavía no liberó, por día);
// - los pagos en espera (efectivo sin pagar, en revisión).
// Llega una página de resultados por item; la planilla viene de «Leer las ventas».
const config = $('Datos de la configuración').first().json;
const cuenta = String(config.cuenta ?? '');
const DIA = 86400000;
const ahora = Date.now();
// Movimientos que no son cobros de una venta.
const NO_SON_VENTAS = new Set(['account_fund', 'cellphone_recharge', 'investment', 'money_exchange']);
const ALIAS = {
  operacion: ['n° de operacion', 'nº de operacion', 'numero de operacion', 'nro de operacion', 'operacion', 'id de pago'],
  fecha: ['fecha', 'dia', 'fecha de pago', 'fecha de venta'],
  monto: ['monto', 'importe', 'total', 'precio'],
};
const ESTADOS = {
  refunded: 'devuelto',
  charged_back: 'con contracargo',
  in_mediation: 'en reclamo',
  cancelled: 'cancelado',
};

const pagos = new Map();
for (const { json } of $input.all()) {
  for (const p of json.results ?? []) {
    if (!p?.id || pagos.has(String(p.id)) || NO_SON_VENTAS.has(p.operation_type)) continue;
    if (cuenta && String(p.collector_id ?? '') !== cuenta) continue;
    if (cuenta && String(p.payer?.id ?? '') === cuenta) continue;
    pagos.set(String(p.id), p);
  }
}
const lista = [...pagos.values()];
const hace = (iso) => ahora - Date.parse(iso);
const ultimos30 = lista.filter((p) => hace(p.date_created) <= 30 * DIA);

// Lo que ya está en la planilla: los N° de operación o, si no hay esa
// columna, cuántas ventas hay de cada fecha y monto (cada fila cuenta una vez).
const filas = $('Leer las ventas').first().json.values ?? [];
const cols = columnas(filas[0] ?? [], ALIAS);
const porOperacion = cols.operacion !== undefined;
const porFechaYMonto = !porOperacion && cols.fecha !== undefined && cols.monto !== undefined;
const col = porOperacion || porFechaYMonto ? 0 : undefined;
const redondo = (n) => Math.round(n * 100) / 100;
const claveFechaMonto = (fecha, monto) => `${fecha}|${redondo(monto)}`;
const enPlanilla = new Set();
const filasPorClave = {};
for (const f of filas.slice(1)) {
  if (porOperacion) {
    const v = texto(f[cols.operacion]).replace(/^'/, '').replace(/\.0+$/, '');
    if (v) enPlanilla.add(v);
  } else if (porFechaYMonto) {
    const fecha = fechaISO(f[cols.fecha]);
    const monto = numero(f[cols.monto]);
    if (fecha && monto !== null) filasPorClave[claveFechaMonto(fecha, monto)] = (filasPorClave[claveFechaMonto(fecha, monto)] ?? 0) + 1;
  }
}
if (porFechaYMonto) {
  // Del más viejo al más nuevo: cada fila de la planilla se usa para un solo pago.
  for (const p of [...lista].sort((a, b) => Date.parse(a.date_created) - Date.parse(b.date_created))) {
    if (p.status === 'refunded' || p.status === 'cancelled' || p.status === 'rejected' || p.status === 'pending') continue;
    const clave = claveFechaMonto(enArgentina(p.date_approved || p.date_created).fecha, Number(p.transaction_amount) || 0);
    if (filasPorClave[clave] > 0) {
      filasPorClave[clave]--;
      enPlanilla.add(String(p.id));
    }
  }
}

const cuando = (iso) => {
  const { fecha, hora } = enArgentina(iso);
  return `${fechaTexto(fecha).slice(0, 5)} ${hora}`;
};
const quien = (p) =>
  [p.payer?.first_name, p.payer?.last_name].map(texto).filter(Boolean).join(' ') ||
  texto(p.card?.cardholder?.name) ||
  texto(p.payer?.email) ||
  'sin nombre';
const devuelto = (p) => ['refunded', 'charged_back', 'in_mediation'].includes(p.status) || Number(p.transaction_amount_refunded) > 0;

// Cobros aprobados hace más de una hora (para no adelantarse a «Pago de Mercado Pago») que no están en la planilla.
const faltan = col === undefined
  ? []
  : ultimos30.filter((p) => p.status === 'approved' && hace(p.date_approved || p.date_created) > 3600000 && !enPlanilla.has(String(p.id)));
const devueltas = ultimos30.filter((p) => enPlanilla.has(String(p.id)) && devuelto(p));

// La última semana.
const semana = lista.filter((p) => p.status === 'approved' && hace(p.date_approved || p.date_created) <= 7 * DIA);
const bruto = semana.reduce((s, p) => s + (Number(p.transaction_amount) || 0), 0);
const neto = semana.reduce((s, p) => s + Number(p.transaction_details?.net_received_amount ?? p.transaction_amount ?? 0), 0);

// La plata por acreditar, por día (neto).
const porDia = {};
for (const p of lista) {
  if (p.status !== 'approved' || p.money_release_status !== 'pending' || !p.money_release_date) continue;
  if (hace(p.money_release_date) > DIA) continue;
  const { fecha } = enArgentina(p.money_release_date);
  porDia[fecha] = (porDia[fecha] ?? 0) + Number(p.transaction_details?.net_received_amount ?? p.transaction_amount ?? 0);
}
const dias = Object.entries(porDia).sort((a, b) => a[0].localeCompare(b[0]));
const porAcreditar = redondo(dias.reduce((s, [, n]) => s + n, 0));

// En espera de pago.
const enEspera = ultimos30.filter((p) => ['pending', 'in_process', 'authorized'].includes(p.status));
const totalEspera = redondo(enEspera.reduce((s, p) => s + (Number(p.transaction_amount) || 0), 0));

const AVISO_FECHA_Y_MONTO =
  'Tu planilla no tiene la columna «N° de operación», así que la cruzamos por fecha y monto. Sumala y la conciliación va a ser exacta: la completa «Pago de Mercado Pago → venta registrada».';
const lineas = [`Conciliación de Mercado Pago de ${config.empresa}: los cobros de los últimos 30 días contra tu planilla de ventas.`, ''];
if (col === undefined) {
  lineas.push(
    'Tu planilla de ventas no tiene las columnas «N° de operación» ni «Fecha» y «Monto», así que no podemos cruzarla con Mercado Pago. Sumá «N° de operación»: la completa «Pago de Mercado Pago → venta registrada».',
  );
} else if (faltan.length) {
  if (porFechaYMonto) lineas.push(AVISO_FECHA_Y_MONTO, '');
  lineas.push(`${plural(faltan.length, 'cobro no está', 'cobros no están')} en tu planilla:`);
  for (const p of faltan) lineas.push(`• ${cuando(p.date_approved || p.date_created)} · ${pesos(Number(p.transaction_amount) || 0)} · ${quien(p)} · operación ${p.id}`);
} else {
  if (porFechaYMonto) lineas.push(AVISO_FECHA_Y_MONTO, '');
  const aprobados = ultimos30.filter((p) => p.status === 'approved').length;
  lineas.push(
    aprobados === 0
      ? 'No hubo cobros en los últimos 30 días.'
      : aprobados === 1
        ? 'El cobro de los últimos 30 días está en tu planilla.'
        : `Los ${aprobados} cobros de los últimos 30 días están en tu planilla.`,
  );
}
if (devueltas.length) {
  lineas.push('', 'Ventas de tu planilla que después cambiaron en Mercado Pago:');
  for (const p of devueltas) {
    const estado = Number(p.transaction_amount_refunded) > 0 && p.status === 'approved'
      ? `devolución parcial de ${pesos(Number(p.transaction_amount_refunded))}`
      : ESTADOS[p.status] ?? p.status;
    lineas.push(`• Operación ${p.id} (${pesos(Number(p.transaction_amount) || 0)}, ${quien(p)}): ${estado}`);
  }
}
lineas.push('', 'La última semana:');
lineas.push(
  semana.length
    ? `Cobraste ${pesos(redondo(bruto))} en ${plural(semana.length, 'pago', 'pagos')}; Mercado Pago se quedó con ${pesos(redondo(bruto - neto))} y te quedaron ${pesos(redondo(neto))} netos.`
    : 'No cobraste por Mercado Pago.',
);
lineas.push('', 'Plata por acreditar:');
if (dias.length) {
  lineas.push(`Mercado Pago todavía te tiene que liberar ${pesos(porAcreditar)} (neto):`);
  for (const [fecha, monto] of dias) lineas.push(`• ${fechaTexto(fecha)}: ${pesos(redondo(monto))}`);
} else {
  lineas.push('No hay plata pendiente de acreditar.');
}
if (enEspera.length) {
  lineas.push('', `En espera de pago o en revisión: ${plural(enEspera.length, 'pago', 'pagos')} por ${pesos(totalEspera)}.`);
}

const diferencias = faltan.length + devueltas.length;
const detalle =
  col === undefined
    ? 'La planilla de ventas no tiene «N° de operación» ni «Fecha» y «Monto»: no se pudo conciliar. Te mandamos el resto del resumen.'
    : (porFechaYMonto ? 'Cruzado por fecha y monto. ' : '') + `Revisamos ${plural(ultimos30.filter((p) => p.status === 'approved').length, 'cobro', 'cobros')} de los últimos 30 días: ` +
      (diferencias
        ? [faltan.length && `${plural(faltan.length, 'no está', 'no están')} en tu planilla`, devueltas.length && `${plural(devueltas.length, 'venta cambió', 'ventas cambiaron')} (devoluciones o contracargos)`].filter(Boolean).join(' y ')
        : 'todo coincide con tu planilla') +
      `. Por acreditar: ${pesos(porAcreditar)}.`;

return [{
  json: {
    asunto: col !== undefined && diferencias
      ? `Conciliación de Mercado Pago: ${plural(diferencias, 'diferencia', 'diferencias')} para revisar`
      : 'Conciliación de Mercado Pago: todo en orden',
    texto: lineas.join('\n'),
    resultado: 'ok',
    detalle,
  },
}];
