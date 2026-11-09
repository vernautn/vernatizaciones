// @incluir planillas
// @incluir tareas
// Lo que se anota en el Historial. Las claves de los avisados quedan como
// vistas: no se vuelven a avisar (aunque falle el mail a alguno de ellos).
const plan = $('A quiénes seguir').first().json;
const r = $('Los nuevos').isExecuted ? $('Los nuevos').first().json : null;
const nuevos = r?.nuevos ?? [];
const enviados = [];
const fallidos = [];
if ($('Mandar los mails').isExecuted) {
  // En el mismo orden que «Un mail por cliente» (sin los que se dieron de baja).
  $('Mandar los mails')
    .all()
    .forEach((item, i) => (item.json.error ? fallidos : enviados).push($('Un mail por cliente').all()[i].json.nombre));
}
const lista = (personas) => personas.slice(0, 10).join(', ') + (personas.length > 10 ? ` y ${personas.length - 10} más` : '');
const tareas = estadoTareas();

let detalle;
if (!nuevos.length) {
  detalle = `Revisamos ${plural(plan.contactos, 'contacto', 'contactos')}: hoy no hay nadie nuevo que haya consultado hace ${plural(plan.dias, 'día', 'días')} o más sin comprar.`;
} else {
  detalle = `Consultaron y todavía no compraron: ${lista(nuevos.map((c) => c.nombre || c.mail))}. Te mandamos la lista.`;
  if (enviados.length) detalle += ` Les escribimos a ${lista(enviados)}.`;
  if (fallidos.length) detalle += ` No pudimos escribirle a ${lista(fallidos)}.`;
  detalle += fraseTareas(tareas);
}

return [
  {
    json: { resultado: fallidos.length || tareas.fallaron ? 'error' : 'ok', detalle: detalle.slice(0, 1900), claves: r?.claves ?? '' },
  },
];
