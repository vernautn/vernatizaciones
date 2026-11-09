// Lo que va a recibir el cliente. Si la IA no respondió bien (error, bloqueo o
// algo que no se entiende), se le dice que le va a escribir una persona y se
// le avisa a la empresa.
const pedido = $('Armar el pedido').first().json;
const { pedido: _pedido, ...contexto } = pedido;
const RESPALDO = '¡Gracias por escribirnos! En un ratito te responde una persona del equipo.';

if (!pedido.usarIA) {
  return [{ json: { ...contexto, respuesta: pedido.respuesta, derivar: false, insatisfecho: false, motivo: '', categoria: '', puntaje: null } }];
}

let leido = null;
const salida = $input.first()?.json ?? {};
if ($prevNode.name === 'Pensar la respuesta con IA' && !salida.error) {
  const candidato = salida.candidates?.[0];
  const bloqueada =
    Boolean(salida.promptFeedback?.blockReason) || !['STOP', 'MAX_TOKENS'].includes(candidato?.finishReason ?? 'STOP');
  const texto = (candidato?.content?.parts ?? [])
    .filter((parte) => !parte.thought && typeof parte.text === 'string')
    .map((parte) => parte.text)
    .join('');
  if (!bloqueada) {
    try {
      leido = JSON.parse(texto);
    } catch {
      leido = null;
    }
  }
}

// Instagram no acepta mensajes de más de 1000 bytes (los acentos ocupan 2).
const bytes = (t) => encodeURIComponent(t).replace(/%[0-9A-F]{2}/g, 'x').length;
function recortar(t) {
  if (contexto.canal !== 'instagram' || bytes(t) <= 1000) return t;
  let corto = t;
  while (bytes(corto + '…') > 1000) corto = corto.slice(0, -1);
  return corto.trimEnd() + '…';
}

const respuesta = recortar(String(leido?.respuesta ?? '').trim().slice(0, 1500));
if (!leido || !respuesta) {
  return [
    {
      json: { ...contexto, respuesta: RESPALDO, derivar: true, insatisfecho: false, motivo: 'La IA no pudo responder este mensaje', categoria: '', puntaje: null },
    },
  ];
}
// Un cliente molesto siempre necesita una persona (aunque la IA no lo haya marcado).
const insatisfecho = leido.insatisfecho === true;
// Para el negocio: qué quiere el cliente y qué tan probable es que compre (si la IA no lo dice, no se inventa).
const CATEGORIAS = ['presupuesto', 'pedido', 'turno', 'reclamo', 'consulta', 'otra'];
const puntaje = Number(leido.puntaje);
return [
  {
    json: {
      ...contexto,
      respuesta,
      derivar: leido.derivar === true || insatisfecho,
      insatisfecho,
      motivo: String(leido.motivo ?? '').trim().slice(0, 300) || (insatisfecho ? 'El cliente está disconforme' : ''),
      categoria: CATEGORIAS.includes(leido.categoria) ? leido.categoria : '',
      puntaje: leido.puntaje !== undefined && leido.puntaje !== null && Number.isFinite(puntaje) ? Math.min(100, Math.max(0, Math.round(puntaje))) : null,
    },
  },
];
