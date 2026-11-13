// @incluir planillas
// El aviso para la empresa y el detalle del Historial. Las respuestas que salieron
// se emparejan por orden con las que se mandaron. Todas las preguntas quedan
// procesadas (sus claves se marcan): las que no se respondieron van en el mail
// para que las conteste una persona desde Mercado Libre.
const config = $('Datos de la configuración').first().json;
const leidas = $('Leer las respuestas').all().map((i) => i.json);
const paraResponder = leidas.filter((p) => p.responder);
const resultados = $('Responder en Mercado Libre').isExecuted
  ? $('Responder en Mercado Libre').all().map((i) => i.json)
  : [];

const respondidas = [];
const pendientes = [];
for (const p of leidas) {
  if (!p.responder) {
    pendientes.push({ ...p, porQue: config.modo === 'responder' ? p.motivo || 'Hace falta una persona.' : 'Elegiste revisar las respuestas antes de que salgan.' });
    continue;
  }
  const r = resultados[paraResponder.indexOf(p)];
  if (r && !r.error) respondidas.push(p);
  else pendientes.push({ ...p, porQue: 'No pudimos mandar la respuesta a Mercado Libre.', fallo: true });
}

const corto = (t) => (t.length > 90 ? `${t.slice(0, 87)}…` : t);
const fallidas = pendientes.filter((p) => p.fallo).length;
const partes = [];
if (respondidas.length) partes.push(`Respondimos ${plural(respondidas.length, 'pregunta', 'preguntas')} en Mercado Libre`);
if (pendientes.length) partes.push(`${plural(pendientes.length, 'pregunta espera', 'preguntas esperan')} que las respondas vos (te las mandamos por mail)`);
const detalle = `${partes.join('. ')}.${respondidas.length === 1 && !pendientes.length ? ` Preguntaron «${corto(respondidas[0].texto)}».` : ''}`;

const bloque = (p) =>
  [
    `• ${p.titulo}`,
    `  Pregunta: ${p.texto}`,
    p.borrador ? `  Respuesta sugerida: ${p.borrador}` : '',
    `  ${p.porQue}`,
    p.link ? `  Publicación: ${p.link}` : '',
  ]
    .filter(Boolean)
    .join('\n');

return [
  {
    json: {
      resultado: fallidas ? 'error' : 'ok',
      detalle,
      claves: leidas.map((p) => `mlp-${p.id}`).join(','),
      avisar: pendientes.length > 0 && Boolean(texto(config.emailAviso)),
      asunto:
        pendientes.length === 1
          ? `Una pregunta de Mercado Libre espera tu respuesta: ${corto(pendientes[0].titulo)}`
          : `${pendientes.length} preguntas de Mercado Libre esperan tu respuesta`,
      texto: [
        'Hola,',
        '',
        'Estas preguntas de tus publicaciones de Mercado Libre esperan que las respondas vos:',
        '',
        ...pendientes.map(bloque).join('\n\n').split('\n'),
        '',
        'Respondelas desde Mercado Libre → Ventas → Preguntas (o desde la app).',
        respondidas.length ? `\nAdemás respondimos ${plural(respondidas.length, 'pregunta', 'preguntas')} sola${respondidas.length === 1 ? '' : 's'}: las ves en el Historial.` : '',
        '',
        'vernatizaciones',
      ].join('\n'),
    },
  },
];
