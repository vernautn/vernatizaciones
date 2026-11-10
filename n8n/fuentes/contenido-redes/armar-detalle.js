// @incluir planillas
// Lo que se anota en el Historial (solo si pasó algo o se disparó a mano).
// Las claves: la de las ideas de la semana (si se anotaron) y la del
// recordatorio de hoy (si salió).
const plan = $('Qué hacer').first().json;
const leidas = $('Leer las ideas').isExecuted ? $('Leer las ideas').first().json : null;
const anotar = $('Anotar las ideas');
const fallaPlanilla = anotar.isExecuted && anotar.first().json.error ? String(anotar.first().json.error.message ?? anotar.first().json.error).slice(0, 200) : '';
const enviados = [];
const fallidos = [];
if ($('Mandar los mails').isExecuted) {
  $('Mandar los mails')
    .all()
    .forEach((item, i) => {
      const m = $('Mails').all()[i].json;
      (item.json.error ? fallidos : enviados).push(m);
    });
}

const partes = [];
if (leidas?.ideas.length && !fallaPlanilla) {
  const n = leidas.ideas.length;
  partes.push(`La IA propuso ${n === 1 ? '1 publicación' : `${n} publicaciones`} para esta semana: ${n === 1 ? 'quedó' : 'quedaron'} en «Borrador» en tu planilla.`);
}
if (leidas?.fallo) partes.push('La IA no pudo armar las ideas de esta semana: lo volvemos a intentar mañana.');
if (fallaPlanilla) partes.push(`No pudimos anotar las ideas en tu planilla (${fallaPlanilla}): lo volvemos a intentar mañana.`);
if (enviados.some((m) => m.tipo === 'ideas')) partes.push('Te avisamos por mail.');
if (enviados.some((m) => m.tipo === 'hoy')) partes.push(`Te recordamos ${plan.aprobadasHoy === 1 ? 'la publicación' : `las ${plan.aprobadasHoy} publicaciones`} de hoy.`);
if (fallidos.length) partes.push(`No pudimos mandarte ${fallidos.length === 1 ? 'un mail' : `${fallidos.length} mails`}: lo volvemos a intentar.`);

const claves = [...enviados.map((m) => m.clave), ...(leidas?.ideas.length && !fallaPlanilla && !enviados.some((m) => m.tipo === 'ideas') ? [plan.claveBorradores] : [])];
const aMano = $('Ejecutar ahora').isExecuted;
return [
  {
    json: {
      resultado: fallaPlanilla || leidas?.fallo || fallidos.length ? 'error' : 'ok',
      detalle: partes.length ? partes.join(' ') : 'Nada para hoy: las ideas de la semana ya están y no hay publicaciones aprobadas para hoy.',
      claves: [...new Set(claves)].join(','),
      registrar: partes.length > 0 || aMano,
    },
  },
];
