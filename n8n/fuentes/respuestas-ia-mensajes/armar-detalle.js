// @incluir planillas
// @incluir tareas
// @incluir meta
// Lo que se anota en el Historial.
const r = $('Leer la respuesta').first().json;
const enviada = $('Guardar la respuesta').isExecuted;
const avisado = $('Avisarte por mail').isExecuted;
// En Instagram y en Messenger no hay número: solo un id que no le sirve a la empresa.
const sinNumero = r.canal === 'instagram' || r.canal === 'messenger';
const canal = { instagram: 'Instagram', messenger: 'Facebook' }[r.canal] || 'WhatsApp';
const cliente = sinNumero ? r.nombre || 'un cliente' : r.nombre ? `${r.nombre} (+${r.contacto})` : `+${r.contacto}`;
const corto = (t) => (t.length > 80 ? t.slice(0, 77) + '…' : t);
const tareas = estadoTareas();

/**
  El error con el que Meta rechazó la respuesta (salida de error del paso que
  responde), o null. El paso se llama distinto en cada canal y nombrar uno que
  no existe en este workflow hace fallar a n8n: por eso el try.
*/
const errorAlResponder = () => {
  for (const paso of ['Responder por WhatsApp', 'Responder por Facebook', 'Responder por Instagram']) {
    try {
      if ($(paso).isExecuted) return $(paso).all(1)?.[0]?.json?.error ?? null;
    } catch {
      // Ese paso no está en este canal.
    }
  }
  return null;
};
// Meta ya no acepta el permiso: la web marca la cuenta como desconectada.
const vencida = !enviada && permisoDeMetaVencido(errorAlResponder());

let detalle;
if (vencida) {
  detalle = `No pudimos responderle por ${canal} a ${cliente}: Meta dejó de aceptar el permiso de tu cuenta.`;
  detalle += avisado ? ' Te mandamos la conversación por mail para que le contestes vos.' : '';
  detalle += ` Volvé a conectar ${canal} en Conexiones.`;
} else if (!enviada) {
  detalle = `No pudimos responderle por ${canal} a ${cliente}.`;
  detalle += avisado ? ' Te mandamos la conversación por mail para que le contestes vos.' : '';
  detalle += ` Revisá la conexión de ${canal} en Conexiones.`;
} else {
  detalle = `Respondimos por ${canal} a ${cliente}`;
  detalle += r.texto ? `, que preguntó «${corto(r.texto)}».` : '.';
  if (r.insatisfecho) detalle += avisado ? ' El cliente parece disconforme: te mandamos la conversación por mail.' : ' El cliente parece disconforme.';
  else if (r.derivar) detalle += avisado ? ' Hace falta una persona: te mandamos la conversación por mail.' : ' Hace falta una persona.';
  else if (avisado) detalle += ' Es una conversación nueva: te avisamos por mail.';
}
// La planilla de información (si la configuraste): sin ella, la IA respondió solo con lo de la configuración.
const planilla = $('Armar el pedido').isExecuted ? $('Armar el pedido').first().json.estadoPlanilla : '';
const problemaPlanilla = {
  fallo: ' No pudimos leer tu planilla de información: la IA respondió solo con lo de la configuración. Fijate que siga existiendo y que la cuenta de Google conectada pueda verla.',
  desconectada: ' No pudimos leer tu planilla de información porque tu cuenta de Google se desconectó: volvé a conectarla en Conexiones.',
  vacia: ' Tu planilla de información está vacía: la IA respondió solo con lo de la configuración.',
}[planilla];
if (problemaPlanilla) detalle += problemaPlanilla;
detalle += fraseTareas(tareas);

const ok = enviada && !tareas.fallaron && planilla !== 'fallo' && planilla !== 'desconectada';
return [{ json: { resultado: ok ? 'ok' : 'error', detalle: detalle.slice(0, 1900), cuentaVencida: vencida ? r.canal : '' } }];
