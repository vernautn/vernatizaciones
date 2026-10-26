// @incluir planillas
// Lo que se anota en el Historial.
const plan = $('A quiénes escribirles').first().json;
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const lista = (personas) => personas.slice(0, 10).join(', ') + (personas.length > 10 ? ` y ${personas.length - 10} más` : '');
const cuando = `del ${fechaTexto(plan.dia)}`;

let detalle;
if (!r) {
  detalle = plan.ventas
    ? `Revisamos ${plural(plan.ventas, 'venta', 'ventas')} ${cuando}: ninguna tiene el mail del cliente.`
    : `No hubo ventas ${cuando} en tu planilla: hoy no hay a quién pedirle una reseña.`;
} else {
  detalle = r.enviados.length
    ? `Le pedimos su opinión a ${lista(r.enviados.map((m) => m.nombre))} (compras ${cuando}).`
    : 'No pudimos mandar ningún pedido de reseña.';
  if (r.fallidos.length) detalle += ` No pudimos escribirle a ${lista(r.fallidos.map((m) => m.nombre))}: lo volvemos a intentar.`;
  if (plan.sinMail) detalle += ` ${plural(plan.sinMail, 'venta no tiene', 'ventas no tienen')} el mail del cliente.`;
}

return [{ json: { resultado: r?.fallidos.length ? 'error' : 'ok', detalle: detalle.slice(0, 1900), claves: r?.claves ?? '' } }];
