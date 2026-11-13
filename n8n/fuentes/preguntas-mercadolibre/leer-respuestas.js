// @incluir planillas
// Lo que dijo la IA de cada pregunta (los items van en el mismo orden). Se
// responde sola solo si la empresa eligió «responder» y la IA no derivó; una
// respuesta con datos de contacto o links (prohibidos en Mercado Libre) o más
// larga de lo permitido no sale: se deriva.
const config = $('Datos de la configuración').first().json;
const preguntas = $('Preguntas para responder').all().map((i) => i.json);
const publicaciones = $('Ver la publicación').all().map((i) => i.json);
const respuestas = $input.all().map((i) => i.json);
const responderSola = config.modo === 'responder';
const PROHIBIDO = /(@|https?:\/\/|www\.|\.com\b|whats\s*app|wsp|instagram|facebook|\b\d{2,4}[\s-]?\d{3,4}[\s-]?\d{4}\b)/i;

function leer(salida) {
  if (!salida || salida.error) return null;
  const candidato = salida.candidates?.[0];
  const bloqueada = Boolean(salida.promptFeedback?.blockReason) || !['STOP', 'MAX_TOKENS'].includes(candidato?.finishReason ?? 'STOP');
  if (bloqueada) return null;
  const t = (candidato?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('');
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
}

return preguntas.map((p, i) => {
  const pub = publicaciones[i] && !publicaciones[i].error ? publicaciones[i] : {};
  const leido = leer(respuestas[i]);
  let respuesta = texto(leido?.respuesta);
  let derivar = !leido || leido.derivar === true || !respuesta;
  let motivo = texto(leido?.motivo);
  if (!leido) motivo = 'La IA no pudo pensar una respuesta.';
  else if (respuesta && PROHIBIDO.test(respuesta)) {
    derivar = true;
    motivo = 'La respuesta tenía datos de contacto o links, que Mercado Libre no permite.';
  } else if (respuesta.length > 2000) {
    derivar = true;
    motivo = 'La respuesta era demasiado larga.';
  }
  return {
    json: {
      ...p,
      titulo: texto(pub.title) || p.publicacion,
      link: texto(pub.permalink),
      respuesta: derivar ? '' : respuesta,
      borrador: respuesta,
      derivar,
      motivo,
      responder: responderSola && !derivar,
    },
  };
});
