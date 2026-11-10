// @incluir planillas
// Los mails que salen en esta vuelta: solo lo que todavía no se avisó (las
// tareas nuevas, una vez cada una; los resúmenes, una vez por día). Si a una
// persona le tocan tareas nuevas y el resumen en la misma vuelta, va todo en
// un solo mail.
const { avisos } = $('Qué hacer').first().json;
const nuevas = new Set($input.first().json.nuevas ?? []);
const empresa = $('Datos de la configuración').first().json.empresa ?? '';
const firma = empresa ? `\n\n${empresa}` : '';
const alTerminar = (varias) => `Cuando ${varias ? 'termines una' : 'la termines'}, poné «Hecha» en «Estado» en la planilla de pendientes.`;

const mails = [];
const resumenes = avisos.filter((a) => a.tipo === 'resumen' && nuevas.has(a.clave));
// Los resúmenes que ya salieron junto con las tareas nuevas de esa persona.
const juntados = new Set();
for (const a of avisos) {
  const saludo = `Hola${a.nombre ? ` ${a.nombre}` : ''}:`;
  if (a.tipo === 'nuevas') {
    const tareas = a.tareas.filter((t) => nuevas.has(t.clave));
    if (!tareas.length) continue;
    const resumen = resumenes.find((r) => r.mail === a.mail);
    const lista = `${tareas.length === 1 ? 'Te asignaron esta tarea' : 'Te asignaron estas tareas'}:\n${tareas.map((t) => t.linea).join('\n')}`;
    mails.push({
      json: {
        tipo: resumen ? 'resumen' : 'nuevas',
        para: a.mail,
        asunto: resumen ? resumen.asunto : tareas.length === 1 ? 'Tenés una tarea nueva' : `Tenés ${tareas.length} tareas nuevas`,
        texto: resumen
          ? `${saludo}\n\n${lista}\n\nTus tareas de hoy:\n\n${resumen.cuerpo}\n\n${alTerminar(true)}${firma}`
          : `${saludo}\n\n${lista}\n\n${alTerminar(tareas.length > 1)}${firma}`,
        claves: [...tareas.map((t) => t.clave), ...(resumen ? [resumen.clave] : [])].join(','),
        tareasNuevas: tareas.length,
      },
    });
    if (resumen) juntados.add(resumen.clave);
  } else if (nuevas.has(a.clave) && !juntados.has(a.clave)) {
    mails.push({
      json: {
        tipo: a.tipo,
        para: a.mail,
        asunto: a.asunto,
        texto: `${saludo}\n\n${a.cuerpo}${a.tipo === 'resumen' ? `\n\n${alTerminar(true)}` : ''}${firma}`,
        claves: a.clave,
        tareasNuevas: 0,
      },
    });
  }
}
return mails.length ? mails : [{ json: { nada: true } }];
