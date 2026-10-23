// Lo que se anota en el Historial.
const r = $('Leer la respuesta').first().json;
const enviada = $('Guardar la respuesta').isExecuted;
const avisado = $('Avisarte por mail').isExecuted;
const cliente = r.nombre ? `${r.nombre} (+${r.contacto})` : `+${r.contacto}`;
const corto = (t) => (t.length > 80 ? t.slice(0, 77) + '…' : t);

let detalle;
if (!enviada) {
  detalle = `No pudimos responderle por WhatsApp a ${cliente}.`;
  detalle += avisado ? ' Te mandamos la conversación por mail para que le contestes vos.' : '';
  detalle += ' Revisá la conexión de WhatsApp en Conexiones.';
} else {
  detalle = `Respondimos por WhatsApp a ${cliente}`;
  detalle += r.texto ? `, que preguntó «${corto(r.texto)}».` : '.';
  if (r.derivar) detalle += avisado ? ' Hace falta una persona: te mandamos la conversación por mail.' : ' Hace falta una persona.';
}

return [{ json: { resultado: enviada ? 'ok' : 'error', detalle: detalle.slice(0, 1900) } }];
