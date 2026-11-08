// @incluir planillas
// @incluir mercadopago
// El resumen del mes con los pagos que cobró la cuenta: bruto, lo que se
// quedó Mercado Pago (comisiones y retenciones), neto, ticket promedio, el
// mejor día, los medios de pago (con la comisión de cada uno) y las
// devoluciones. Llega una página de
// resultados por item.
const config = $('Datos de la configuración').first().json;
const periodo = $('Armar el período').first().json;
const cuenta = String(config.cuenta ?? '');
// Movimientos que no son cobros de una venta.
const NO_SON_VENTAS = new Set(['account_fund', 'cellphone_recharge', 'investment', 'money_exchange']);
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const paginas = $input.all().map((i) => i.json);
const pagos = new Map();
for (const p of paginas.flatMap((pag) => pag.results ?? [])) {
  if (!p?.id || pagos.has(String(p.id)) || NO_SON_VENTAS.has(p.operation_type)) continue;
  if (cuenta && String(p.collector_id ?? '') !== cuenta) continue;
  if (cuenta && String(p.payer?.id ?? '') === cuenta) continue;
  pagos.set(String(p.id), p);
}
// Si se llegó al tope de páginas, el resumen puede estar incompleto.
const incompleto = paginas.length >= 40 && (paginas[paginas.length - 1].results ?? []).length >= 50;

let bruto = 0;
let neto = 0;
let cantidad = 0;
let devueltas = 0;
let devuelto = 0;
const porDia = {};
const porMedio = {};
const comisionPorMedio = {};
for (const p of pagos.values()) {
  const monto = Number(p.transaction_amount) || 0;
  if (['refunded', 'charged_back'].includes(p.status)) {
    devueltas++;
    devuelto += Number(p.transaction_amount_refunded) || monto;
    continue;
  }
  if (p.status !== 'approved') continue;
  cantidad++;
  bruto += monto;
  neto += Number(p.transaction_details?.net_received_amount ?? monto);
  const { fecha } = enArgentina(p.date_approved || p.date_created);
  porDia[fecha] = (porDia[fecha] ?? 0) + monto;
  const medio = medioDePago(p.payment_type_id);
  porMedio[medio] = (porMedio[medio] ?? 0) + monto;
  comisionPorMedio[medio] = (comisionPorMedio[medio] ?? 0) + monto - Number(p.transaction_details?.net_received_amount ?? monto);
}
const redondo = (n) => Math.round(n * 100) / 100;
bruto = redondo(bruto);
neto = redondo(neto);
const comisiones = redondo(bruto - neto);
const mejor = Object.entries(porDia).sort((a, b) => b[1] - a[1])[0];
const medios = Object.entries(porMedio)
  .sort((a, b) => b[1] - a[1])
  .map(([nombre, total]) => `${nombre} ${Math.round((total / bruto) * 100)}%`);

const lineas = [`Resumen de Mercado Pago de ${periodo.mes}`, ''];
if (cantidad) {
  lineas.push(
    `Cobraste ${pesos(bruto)} en ${plural(cantidad, 'pago', 'pagos')} (ticket promedio ${pesos(Math.round(bruto / cantidad))}).`,
    `Mercado Pago se quedó con ${pesos(comisiones)} en comisiones y retenciones (${((comisiones / bruto) * 100).toFixed(1).replace('.', ',')}%): te quedaron ${pesos(neto)} netos.`,
  );
  if (mejor) {
    lineas.push(`El mejor día fue el ${DIAS[new Date(`${mejor[0]}T12:00:00Z`).getUTCDay()]} ${fechaTexto(mejor[0]).slice(0, 5)}, con ${pesos(redondo(mejor[1]))}.`);
  }
  lineas.push(`Por medio de pago: ${medios.join(' · ')}.`);
  // Cuánto cobra Mercado Pago con cada medio (sobre lo que se cobró con ese medio).
  const porcentaje = (parte, total) => `${((parte / total) * 100).toFixed(1).replace('.', ',')}%`;
  const comisionesPorMedio = Object.entries(porMedio)
    .sort((a, b) => b[1] - a[1])
    .map(([nombre, total]) => `${nombre} ${pesos(redondo(comisionPorMedio[nombre]))} (${porcentaje(comisionPorMedio[nombre], total)})`);
  lineas.push(`Comisiones por medio de pago: ${comisionesPorMedio.join(' · ')}.`);
} else {
  lineas.push(`En ${periodo.mes} no cobraste por Mercado Pago.`);
}
if (devueltas) lineas.push(`Devoluciones: ${plural(devueltas, 'pago', 'pagos')} por ${pesos(redondo(devuelto))}.`);
if (incompleto) lineas.push('', 'Tuviste tantos pagos que el resumen muestra los primeros 2.000.');

return [
  {
    json: {
      asunto: `Tu mes en Mercado Pago: ${cantidad ? `${pesos(bruto)} cobrados` : 'sin cobros'} (${periodo.mes})`,
      texto: lineas.join('\n'),
      resultado: 'ok',
      detalle: cantidad
        ? `Resumen de ${periodo.mes} enviado: ${pesos(bruto)} en ${plural(cantidad, 'pago', 'pagos')} (${pesos(neto)} netos).`
        : `Resumen de ${periodo.mes} enviado: no hubo cobros por Mercado Pago.`,
    },
  },
];
