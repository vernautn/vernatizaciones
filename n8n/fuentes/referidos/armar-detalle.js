// Lo que se anota en el Historial, con las claves de lo que ya se avisó: el
// aviso a vos solo si salió, y cada agradecimiento solo si salió (lo que
// falló se reintenta en la vuelta siguiente).
const plan = $('A quiénes escribirles').first().json;
const respuesta = $('Avisarte').isExecuted ? $('Avisarte').first().json : null;
const avisado = Boolean(respuesta && !respuesta.error);
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const lista = (xs) => xs.slice(0, 10).join(', ') + (xs.length > 10 ? ` y ${xs.length - 10} más` : '');

let detalle = plan.recomendaciones.length
  ? `Recomendaciones que terminaron en venta: ${lista(plan.recomendaciones)}.`
  : 'Agradecimientos a quienes te recomendaron.';
if (plan.aviso) detalle += avisado ? ' Te avisamos.' : ' No pudimos mandarte el aviso: lo volvemos a intentar.';
if (r?.enviados.length) detalle += ` Les agradecimos a ${lista(r.enviados.map((m) => m.nombre))}.`;
if (r?.fallidos.length) detalle += ` No pudimos escribirle a ${lista(r.fallidos.map((m) => m.nombre))}: lo volvemos a intentar.`;

const claves = [avisado ? plan.clavesAviso : '', r?.claves ?? ''].filter(Boolean).join(',');
return [
  {
    json: {
      resultado: (plan.aviso && !avisado) || r?.fallidos.length ? 'error' : 'ok',
      detalle: detalle.slice(0, 1900),
      claves,
    },
  },
];
