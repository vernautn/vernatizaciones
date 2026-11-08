// @incluir planillas
// Lo que se anota en el Historial: solo si pasó algo (corre cada 30 minutos)
// o si se disparó a mano. Las claves son las de los mails que salieron.
const plan = $('Qué hacer').first().json;
const c = $('Links creados').first().json;
const p = $('Pagos encontrados').first().json;
const r = $('Resultado de los envíos').first().json;
const planilla = $('Anotar en la planilla');
const fallaPlanilla = planilla.isExecuted && planilla.first().json.error
  ? String(planilla.first().json.error.message ?? planilla.first().json.error).slice(0, 200)
  : '';
const lista = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0]);
const quien = (x) => `fila ${x.fila}${x.cliente ? ` (${x.cliente}, ${pesos(x.monto)})` : ` (${pesos(x.monto)})`}`;

const partes = [];
if (c.creados.length) partes.push(`Creamos ${plural(c.creados.length, 'link de pago', 'links de pago')}: ${lista(c.creados.map(quien))}.`);
if (p.pagados.length) partes.push(`${p.pagados.length === 1 ? 'Se pagó' : 'Se pagaron'} ${lista(p.pagados)}.`);
if (p.vencidos.length) partes.push(`${p.vencidos.length === 1 ? 'Venció sin pagarse' : 'Vencieron sin pagarse'} ${lista(p.vencidos)}.`);
const enviados = r?.enviados ?? [];
const recordados = enviados.filter((m) => m.clave.startsWith('link_rec-'));
const links = enviados.filter((m) => !m.clave.startsWith('link_rec-'));
if (links.length) partes.push(`Les mandamos el link a ${lista(links.map((m) => m.nombre))}.`);
if (recordados.length) partes.push(`Les recordamos el pago a ${lista(recordados.map((m) => m.nombre))}.`);
if (r?.fallidos.length) partes.push(`No pudimos escribirle a ${lista(r.fallidos.map((m) => m.nombre))}: lo volvemos a intentar.`);
if (c.fallidos.length) partes.push(`Mercado Pago no creó el link de ${lista(c.fallidos)}: quedó en «Revisar» con el motivo.`);
if (plan.aRevisar.length) partes.push(`Para revisar: ${plan.aRevisar.slice(0, 5).map((t) => t.replace(/\.$/, '')).join('; ')}${plan.aRevisar.length > 5 ? '; …' : ''}.`);
if (p.sinRevisar) partes.push(`No pudimos consultar ${plural(p.sinRevisar, 'pago', 'pagos')} en Mercado Pago: lo volvemos a intentar.`);
if (plan.pendientes) partes.push(`${plural(plan.pendientes, 'cobro quedó', 'cobros quedaron')} para la próxima vuelta.`);
if (fallaPlanilla) {
  partes.push(
    `No pudimos anotarlo en la planilla (${fallaPlanilla}), así que no mandamos ningún mail.${c.creados.length ? ' En la próxima vuelta creamos los links de nuevo.' : ''}`,
  );
}

const aMano = $('Ejecutar ahora').isExecuted;
return [
  {
    json: {
      resultado: fallaPlanilla || c.fallidos.length || r?.fallidos.length ? 'error' : 'ok',
      detalle: partes.length ? partes.join(' ') : 'No había links para crear ni pagos nuevos.',
      claves: r?.claves ?? '',
      registrar: partes.length > 0 || aMano,
    },
  },
];
