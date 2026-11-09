// @incluir planillas
// Lo que se anota en el Historial.
const plan = $('A quiénes escribirles').first().json;
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const lista = (xs) => xs.slice(0, 10).join(', ') + (xs.length > 10 ? ` y ${xs.length - 10} más` : '');
const quien = (m) => (m.servicio ? `${m.nombre} (${m.servicio})` : m.nombre);

let detalle;
if (!r) {
  detalle = plan.candidatos.length
    ? 'A los que les tocaba volver ya les habíamos escrito.'
    : 'Hoy no le toca volver a ningún cliente.';
} else {
  detalle = r.enviados.length
    ? `Les escribimos para que reserven su próximo turno a ${plural(r.enviados.length, 'cliente', 'clientes')}: ${lista(r.enviados.map(quien))}.`
    : 'No pudimos mandar ningún mail.';
  if (r.enviados.length && plan.conLink) detalle += ' Con el link de tu página de reservas.';
  if (r.fallidos.length) detalle += ` No pudimos escribirle a ${lista(r.fallidos.map(quien))}: lo volvemos a intentar.`;
}
if (plan.conProximo) detalle += ` ${plural(plan.conProximo, 'cliente ya tiene', 'clientes ya tienen')} el próximo turno reservado.`;

return [{ json: { resultado: r?.fallidos.length ? 'error' : 'ok', detalle: detalle.slice(0, 1900), claves: r?.claves ?? '' } }];
