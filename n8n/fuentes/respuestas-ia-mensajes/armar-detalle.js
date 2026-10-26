// @incluir planillas
// @incluir tareas
// Lo que se anota en el Historial.
const r = $('Leer la respuesta').first().json;
const enviada = $('Guardar la respuesta').isExecuted;
const avisado = $('Avisarte por mail').isExecuted;
const instagram = r.canal === 'instagram';
const canal = instagram ? 'Instagram' : 'WhatsApp';
const cliente = instagram ? r.nombre || 'un cliente' : r.nombre ? `${r.nombre} (+${r.contacto})` : `+${r.contacto}`;
const corto = (t) => (t.length > 80 ? t.slice(0, 77) + '…' : t);
const tareas = estadoTareas();

let detalle;
if (!enviada) {
  detalle = `No pudimos responderle por ${canal} a ${cliente}.`;
  detalle += avisado ? ' Te mandamos la conversación por mail para que le contestes vos.' : '';
  detalle += ` Revisá la conexión de ${canal} en Conexiones.`;
} else {
  detalle = `Respondimos por ${canal} a ${cliente}`;
  detalle += r.texto ? `, que preguntó «${corto(r.texto)}».` : '.';
  if (r.derivar) detalle += avisado ? ' Hace falta una persona: te mandamos la conversación por mail.' : ' Hace falta una persona.';
  else if (avisado) detalle += ' Es una conversación nueva: te avisamos por mail.';
}
detalle += fraseTareas(tareas);

return [{ json: { resultado: enviada && !tareas.fallaron ? 'ok' : 'error', detalle: detalle.slice(0, 1900) } }];
