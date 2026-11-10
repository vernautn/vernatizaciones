// @incluir planillas
// @incluir celdas
// Las publicaciones que propuso la IA, para la planilla (en «Borrador»): una
// por día de los que quedaban libres, sin fórmulas. Si la IA falló o no
// devolvió nada que sirva, no se anota nada (se vuelve a pedir mañana).
const plan = $('Qué hacer').first().json;
const salida = $input.first().json ?? {};
const candidato = salida.candidates?.[0];
const bloqueada = Boolean(salida.promptFeedback?.blockReason) || !['STOP', 'MAX_TOKENS'].includes(candidato?.finishReason ?? 'STOP');
let leido = null;
if (!salida.error && !bloqueada) {
  try {
    leido = JSON.parse(
      (candidato?.content?.parts ?? [])
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join(''),
    );
  } catch {
    leido = null;
  }
}

const libres = new Set(plan.libres);
const ideas = [];
for (const p of Array.isArray(leido?.publicaciones) ? leido.publicaciones : []) {
  const fecha = texto(p?.fecha);
  const cuerpo = String(p?.texto ?? '').trim().slice(0, 2200);
  if (!libres.has(fecha) || !cuerpo || ideas.length >= plan.pedir) continue;
  libres.delete(fecha);
  ideas.push({
    fecha,
    red: texto(p?.red).slice(0, 40) || 'Instagram',
    texto: cuerpo,
    hashtags: texto(p?.hashtags).replace(/\s+/g, ' ').slice(0, 300),
    imagen: texto(p?.imagen).replace(/\s+/g, ' ').slice(0, 300),
  });
}
ideas.sort((a, b) => a.fecha.localeCompare(b.fecha));

const data = [];
ideas.forEach((idea, i) => {
  const fila = plan.ultimaFila + 1 + i;
  const anotar = (campo, valor) => data.push(celda(plan.hoja, fila, plan.columnas[campo], valor));
  anotar('fecha', idea.fecha);
  anotar('red', seguro(idea.red));
  anotar('texto', seguro(idea.texto));
  anotar('hashtags', seguro(idea.hashtags));
  anotar('imagen', seguro(idea.imagen));
  anotar('estado', 'Borrador');
  anotar('comentario', 'Idea de la IA: revisala, cambiá lo que quieras y poné «Aprobada» si la vas a publicar.');
});
return [
  {
    json: {
      hayIdeas: ideas.length > 0,
      ideas,
      fallo: !leido,
      cuerpo: { valueInputOption: 'USER_ENTERED', data: ideas.length ? [...plan.nuevas, ...data] : [] },
    },
  },
];
