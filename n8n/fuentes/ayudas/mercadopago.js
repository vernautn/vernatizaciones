// --- Ayudas para pagos de Mercado Pago (n8n/fuentes/ayudas/mercadopago.js) ---
const MEDIOS_MP = {
  account_money: 'dinero en cuenta',
  credit_card: 'tarjeta de crédito',
  debit_card: 'tarjeta de débito',
  prepaid_card: 'tarjeta prepaga',
  ticket: 'efectivo',
  atm: 'cajero',
  bank_transfer: 'transferencia',
  digital_currency: 'Mercado Crédito',
  digital_wallet: 'billetera digital',
};
/** «tarjeta de crédito en 3 cuotas», «dinero en cuenta»… */
const medioDePago = (tipo, cuotas = 1) =>
  (MEDIOS_MP[tipo] ?? (tipo || 'otro medio')) + (tipo === 'credit_card' && cuotas > 1 ? ` en ${cuotas} cuotas` : '');
/** Fecha y hora de Argentina de una fecha de Mercado Pago: { fecha: 'AAAA-MM-DD', hora: 'HH:MM' }. */
function enArgentina(iso) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Argentina/Buenos_Aires',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}
// --- Fin de las ayudas de Mercado Pago ---
