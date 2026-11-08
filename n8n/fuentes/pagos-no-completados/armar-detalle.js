// Lo que se anota en el Historial, con las claves de lo que ya se avisó: el
// aviso a vos solo si salió, y cada mail a un cliente solo si salió (lo que
// falló se reintenta en la vuelta siguiente).
const plan = $('A quiénes escribirles').first().json;
const respuesta = $('Avisarte').isExecuted ? $('Avisarte').first().json : null;
const avisado = Boolean(respuesta && !respuesta.error);
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const lista = (personas) => personas.slice(0, 10).join(', ') + (personas.length > 10 ? ` y ${personas.length - 10} más` : '');

const partes = [];
if (plan.rechazados) partes.push(plural(plan.rechazados, 'pago rechazado', 'pagos rechazados'));
if (plan.pendientes) partes.push(plural(plan.pendientes, 'pago pendiente', 'pagos pendientes'));
let detalle = partes.length ? `${partes.join(' y ')} en Mercado Pago.` : 'Recordatorios de pagos pendientes.';
if (plan.aviso) detalle += avisado ? ' Te avisamos.' : ' No pudimos mandarte el aviso: lo volvemos a intentar.';
if (r?.enviados.length) detalle += ` Les escribimos a ${lista(r.enviados.map((m) => m.nombre))}.`;
if (r?.fallidos.length) detalle += ` No pudimos escribirle a ${lista(r.fallidos.map((m) => m.nombre))}: lo volvemos a intentar.`;

const claves = [avisado ? plan.clavesAviso : '', r?.claves ?? ''].filter(Boolean).join(',');
return [{
  json: {
    resultado: (plan.aviso && !avisado) || r?.fallidos.length ? 'error' : 'ok',
    detalle: detalle.slice(0, 1900),
    claves,
  },
}];
