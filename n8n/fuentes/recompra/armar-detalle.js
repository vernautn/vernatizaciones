// @incluir planillas
// Lo que se anota en el Historial.
const plan = $('Qué recordar').first().json;
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const lista = (xs) => xs.slice(0, 10).join(', ') + (xs.length > 10 ? ` y ${xs.length - 10} más` : '');

let detalle;
if (!r) {
  // Si había recordatorios pero ya se habían mandado todos, la vuelta termina antes de llegar acá.
  detalle = `Revisamos las compras de ${plural(plan.clientes, 'cliente', 'clientes')}: hoy a nadie le toca volver a comprar.`;
} else {
  detalle = r.enviados.length
    ? `Les recordamos volver a comprar a ${lista(r.enviados.map((m) => `${m.nombre} (${m.productos.join(', ')})`))}.`
    : '';
  if (r.fallidos.length) detalle += ` No pudimos escribirle a ${lista(r.fallidos.map((m) => m.nombre))}: lo volvemos a intentar mañana.`;
}

return [{ json: { resultado: r?.fallidos.length ? 'error' : 'ok', detalle: detalle.trim().slice(0, 1900), claves: r?.claves ?? '' } }];
