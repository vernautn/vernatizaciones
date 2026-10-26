// El aviso al vendedor con los datos del contacto y, si se pidió a la IA, lo
// que entendió de la consulta y una respuesta sugerida. Si la IA no respondió
// bien (error, bloqueo o algo que no se entiende), el aviso sale igual.
const c = $('Datos del contacto').first().json;
const CATEGORIAS = { presupuesto: 'Presupuesto', pedido: 'Pedido', turno: 'Turno', reclamo: 'Reclamo', consulta: 'Consulta', otra: 'Otra' };
const PRIORIDADES = ['alta', 'media', 'baja'];

let analisis = null;
const salida = $input.first()?.json ?? {};
if ($prevNode.name === 'Analizar la consulta con IA' && !salida.error) {
  const candidato = salida.candidates?.[0];
  const bloqueada =
    Boolean(salida.promptFeedback?.blockReason) || !['STOP', 'MAX_TOKENS'].includes(candidato?.finishReason ?? 'STOP');
  const texto = (candidato?.content?.parts ?? [])
    .filter((parte) => !parte.thought && typeof parte.text === 'string')
    .map((parte) => parte.text)
    .join('');
  let leido = null;
  if (!bloqueada) {
    try {
      leido = JSON.parse(texto);
    } catch {
      leido = null;
    }
  }
  const linea = (t, maximo) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, maximo);
  if (leido && CATEGORIAS[leido.categoria] && PRIORIDADES.includes(leido.prioridad)) {
    analisis = {
      categoria: CATEGORIAS[leido.categoria],
      prioridad: leido.prioridad,
      resumen: linea(leido.resumen, 300),
      borrador: String(leido.borrador ?? '').trim().slice(0, 2000),
    };
  }
}
const iaFallo = c.usarIA && !analisis;

const aviso = [
  'Llegó un cliente nuevo desde el formulario de tu web:',
  '',
  `Nombre: ${c.nombre}`,
  `Mail: ${c.email}`,
  `Teléfono: ${c.telefono || '(no lo dejó)'}`,
  'Mensaje:',
  c.mensaje || '(sin mensaje)',
];
if (analisis) {
  aviso.push(
    '',
    `Lo que entendió la IA: ${analisis.categoria.toLowerCase()}, prioridad ${analisis.prioridad}. ${analisis.resumen}`,
    '',
    'Respuesta sugerida (revisala y completala antes de mandarla):',
    analisis.borrador,
  );
}
if (iaFallo) aviso.push('', '(Esta vez la IA no pudo analizar la consulta.)');
aviso.push('', 'Respondé este mail para escribirle directamente.');

const etiqueta = analisis ? ` · ${analisis.categoria}${analisis.prioridad === 'alta' ? ' · prioridad alta' : ''}` : '';
return [{ json: { asuntoAviso: `Cliente nuevo: ${c.nombre}${etiqueta}`, aviso: aviso.join('\n'), analisis, iaFallo } }];
