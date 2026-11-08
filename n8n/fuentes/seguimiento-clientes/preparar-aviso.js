// El aviso al vendedor con los datos del contacto y, si se pidió a la IA, lo
// que entendió de la consulta (con un puntaje de 0 a 100: qué tan probable es
// que termine en una venta) y una respuesta sugerida. Si la IA no respondió
// bien (error, bloqueo o algo que no se entiende), el aviso sale igual.
// A quién: si la empresa cargó vendedores, por tipo de consulta
// («presupuesto: ana@…») o por turnos entre los mails sueltos (el mismo
// cliente, siempre al mismo vendedor); si no, al mail del vendedor de siempre.
const c = $('Datos del contacto').first().json;
const config = $('Datos de la configuración').first().json;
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
    const puntaje = Number(leido.puntaje);
    analisis = {
      categoria: CATEGORIAS[leido.categoria],
      prioridad: leido.prioridad,
      puntaje: Number.isFinite(puntaje) ? Math.min(100, Math.max(0, Math.round(puntaje))) : null,
      resumen: linea(leido.resumen, 300),
      borrador: String(leido.borrador ?? '').trim().slice(0, 2000),
    };
  }
}
const iaFallo = c.usarIA && !analisis;

// El vendedor que lo atiende.
const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const esMail = (t) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
const porTipo = {};
const turnos = [];
for (const linea of String(config.vendedores ?? '').split(/[\r\n,;]+/).map((l) => l.trim()).filter(Boolean)) {
  const m = linea.match(/^(.+?)\s*:\s*(\S+)$/);
  if (m && esMail(m[2])) porTipo[normalizar(m[1])] = m[2];
  else if (esMail(linea)) turnos.push(linea);
}
let vendedor = String(config.emailVendedor ?? '');
let porQue = '';
const tipo = analisis ? normalizar(analisis.categoria) : '';
if (tipo && porTipo[tipo]) {
  vendedor = porTipo[tipo];
  porQue = `por ser ${tipo}`;
} else if (turnos.length) {
  // Siempre el mismo para el mismo cliente: un número sacado de su mail.
  let h = 0;
  for (const letra of c.email.toLowerCase()) h = (h * 31 + letra.charCodeAt(0)) >>> 0;
  vendedor = turnos[h % turnos.length];
  porQue = 'por turno';
}

const aviso = [
  'Llegó un cliente nuevo desde el formulario de tu web:',
  '',
  `Nombre: ${c.nombre}`,
  `Mail: ${c.email}`,
  `Teléfono: ${c.telefono || '(no lo dejó)'}`,
  'Mensaje:',
  c.mensaje || '(sin mensaje)',
];
if (c.recomendado) aviso.push('', `Lo recomendó: ${c.recomendado}`);
if (analisis) {
  aviso.push(
    '',
    `Lo que entendió la IA: ${analisis.categoria.toLowerCase()}, prioridad ${analisis.prioridad}${analisis.puntaje === null ? '' : `, puntaje ${analisis.puntaje}/100`}. ${analisis.resumen}`,
    '',
    'Respuesta sugerida (revisala y completala antes de mandarla):',
    analisis.borrador,
  );
}
if (iaFallo) aviso.push('', '(Esta vez la IA no pudo analizar la consulta.)');
if (porQue) aviso.push('', `Te lo asignamos a vos ${porQue}.`);
aviso.push('', 'Respondé este mail para escribirle directamente.');

const etiqueta = analisis ? ` · ${analisis.categoria}${analisis.prioridad === 'alta' ? ' · prioridad alta' : ''}` : '';
return [{ json: { asuntoAviso: `Cliente nuevo: ${c.nombre}${etiqueta}`, aviso: aviso.join('\n'), analisis, iaFallo, vendedor } }];
