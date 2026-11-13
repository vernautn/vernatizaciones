// El mail para la empresa: cuando hace falta una persona (la IA no tenía la
// respuesta, el cliente pidió hablar con alguien, o no se le pudo responder),
// o cuando empieza una conversación y la empresa pidió que le avisemos.
const r = $('Leer la respuesta').first().json;
const enviada = $('Guardar la respuesta').isExecuted;
// En Instagram y en Messenger no hay número: solo un id que no le sirve a la empresa.
const sinNumero = r.canal === 'instagram' || r.canal === 'messenger';
const canal = { instagram: 'Instagram', messenger: 'Facebook' }[r.canal] || 'WhatsApp';
const cliente = sinNumero ? r.nombre || 'Un cliente' : r.nombre ? `${r.nombre} (+${r.contacto})` : `+${r.contacto}`;
const linea = ({ rol, texto }) => `${rol === 'negocio' ? 'Respuesta' : 'Cliente'}: ${texto}`;

const conversacion = [...r.historial, { rol: 'cliente', texto: r.texto || '(mandó algo que no es texto)' }];
if (enviada) conversacion.push({ rol: 'negocio', texto: r.respuesta });

// Solo para avisar: la IA ya respondió y no hace falta nadie.
const soloAviso = enviada && !r.derivar;
const asunto = !enviada
  ? `No pudimos responderle a ${r.nombre || 'un cliente'} por ${canal}`
  : r.insatisfecho
    ? `${r.nombre || 'Un cliente'} está disconforme: respondele por ${canal}`
    : soloAviso
      ? `Nueva conversación por ${canal}: ${r.nombre || 'un cliente'}`
      : `${r.nombre || 'Un cliente'} necesita que le respondas por ${canal}`;
const primera = !enviada
  ? `${cliente} te escribió por ${canal} y no pudimos mandarle la respuesta. Revisá la conexión de ${canal} en Conexiones y respondele vos.`
  : r.insatisfecho
    ? `${cliente} te escribió por ${canal} y parece molesto o disconforme. La IA le pidió disculpas y le dijo que le escribe una persona: conviene que le respondas vos cuanto antes.`
    : soloAviso
      ? `${cliente} empezó una conversación por ${canal} y le respondió la IA. No hace falta que hagas nada; si querés, podés seguirla vos.`
      : `${cliente} te escribió por ${canal} y hace falta que sigas vos la conversación.`;
const clasificacion = r.categoria
  ? `Tipo de consulta: ${r.categoria}${r.puntaje === null || r.puntaje === undefined ? '' : ` · puntaje ${r.puntaje}/100`}.`
  : '';
const texto = [
  primera,
  r.motivo ? `Motivo: ${r.motivo}.` : '',
  clasificacion,
  '',
  'La conversación:',
  ...conversacion.slice(-10).map(linea),
  '',
  r.canal === 'instagram'
    ? 'Para escribirle, entrá a los mensajes de tu cuenta de Instagram: es la conversación con este mensaje.'
    : r.canal === 'messenger'
      ? 'Para escribirle, entrá a los mensajes de tu página de Facebook (o a Meta Business Suite): es la conversación con este mensaje.'
      : `Para escribirle: https://wa.me/${r.contacto}`,
]
  .filter((l, i) => l !== '' || i > 0)
  .join('\n');

return [{ json: { asunto, texto } }];
