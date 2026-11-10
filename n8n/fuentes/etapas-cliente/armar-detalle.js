// @incluir planillas
// Lo que se anota en el Historial.
const plan = $('A quiénes escribirles').first().json;
const r = $('Resultado de los envíos').isExecuted ? $('Resultado de los envíos').first().json : null;
const lista = (xs) => xs.slice(0, 10).join(', ') + (xs.length > 10 ? ` y ${xs.length - 10} más` : '');
const quien = (m) => `${m.nombre} (${m.etapa})`;

let detalle;
if (!r) {
  detalle = plan.candidatos.length
    ? 'A los clientes que cambiaron de etapa ya les habíamos escrito.'
    : `Revisamos ${plural(plan.clientes, 'cliente', 'clientes')}: hoy ninguno cambió de etapa.`;
} else {
  detalle = r.enviados.length ? `Les escribimos a ${lista(r.enviados.map(quien))}.` : 'No pudimos mandar ningún mail.';
  if (r.fallidos.length) detalle += ` No pudimos escribirle a ${lista(r.fallidos.map(quien))}: lo volvemos a intentar.`;
}
return [{ json: { resultado: r?.fallidos.length ? 'error' : 'ok', detalle: detalle.slice(0, 1900), claves: r?.claves ?? '' } }];
