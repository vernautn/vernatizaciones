// Lo que se anota en el Historial, con las claves de lo que ya se avisó (el
// aviso a vos y cada mail a un cliente, solo si salieron).
const plan = $('A quiénes escribirles').first().json;
const respuesta = $('Avisarte').isExecuted ? $('Avisarte').first().json : null;
const avisado = Boolean(respuesta && !respuesta.error);
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const lista = (personas) => personas.slice(0, 10).join(', ') + (personas.length > 10 ? ` y ${personas.length - 10} más` : '');

let detalle = plan.cantidad ? `${plural(plan.cantidad, 'devolución', 'devoluciones')} en Mercado Pago.` : 'Avisos de devoluciones.';
if (plan.aviso) detalle += avisado ? ' Te avisamos.' : ' No pudimos mandarte el aviso: lo volvemos a intentar.';
if (r?.enviados.length) detalle += ` Les avisamos a ${lista(r.enviados.map((m) => m.nombre))}.`;
if (r?.fallidos.length) detalle += ` No pudimos escribirle a ${lista(r.fallidos.map((m) => m.nombre))}: lo volvemos a intentar.`;

return [{
  json: {
    resultado: (plan.aviso && !avisado) || r?.fallidos.length ? 'error' : 'ok',
    detalle: detalle.slice(0, 1900),
    claves: [avisado ? plan.clavesAviso : '', r?.claves ?? ''].filter(Boolean).join(','),
  },
}];
