// El mail para la empresa cuando hace falta una persona: la IA no tenía la
// respuesta, el cliente pidió hablar con alguien, o no se le pudo responder.
const r = $('Leer la respuesta').first().json;
const enviada = $('Guardar la respuesta').isExecuted;
const cliente = r.nombre ? `${r.nombre} (+${r.contacto})` : `+${r.contacto}`;
const linea = ({ rol, texto }) => `${rol === 'negocio' ? 'Respuesta' : 'Cliente'}: ${texto}`;

const conversacion = [...r.historial, { rol: 'cliente', texto: r.texto || '(mandó algo que no es texto)' }];
if (enviada) conversacion.push({ rol: 'negocio', texto: r.respuesta });

const asunto = enviada
  ? `${r.nombre || 'Un cliente'} necesita que le respondas por WhatsApp`
  : `No pudimos responderle a ${r.nombre || 'un cliente'} por WhatsApp`;
const texto = [
  enviada
    ? `${cliente} te escribió por WhatsApp y hace falta que sigas vos la conversación.`
    : `${cliente} te escribió por WhatsApp y no pudimos mandarle la respuesta. Revisá la conexión de WhatsApp en Conexiones y respondele vos.`,
  r.motivo ? `Motivo: ${r.motivo}.` : '',
  '',
  'La conversación:',
  ...conversacion.slice(-10).map(linea),
  '',
  `Para escribirle: https://wa.me/${r.contacto}`,
]
  .filter((l, i) => l !== '' || i > 0)
  .join('\n');

return [{ json: { asunto, texto } }];
