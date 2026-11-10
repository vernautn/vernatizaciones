// @incluir planillas
// @incluir tareas
// El mail para vos con las novedades del equipo: quién entra, quién se va y
// quién va a faltar, con los pasos de cada caso (aunque no se hayan podido
// anotar como tareas, van en el mail).
const config = $('Datos de la configuración').first().json;
const n = $('Qué anotar').first().json;
if (n.nada) return [{ json: { nada: true, claves: '' } }];

const cuando = (dias) => (dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : dias > 1 ? `en ${dias} días` : `hace ${plural(-dias, 'día', 'días')}`);
const pasos = (lista) => (lista.length ? `\n${lista.map((p) => `  · ${p}`).join('\n')}` : '');
const partes = [];
if (n.altas.length) {
  partes.push(
    `Ingresos:\n${n.altas
      .map((a) => `- ${a.nombre}${a.puesto ? ` (${a.puesto})` : ''} ${a.dias < 0 ? 'empezó' : 'empieza'} el ${fechaTexto(a.fecha)} (${cuando(a.dias)}).${pasos(n.pasosIngreso)}`)
      .join('\n')}`,
  );
}
if (n.bajas.length) {
  partes.push(
    `Egresos:\n${n.bajas
      .map((b) => `- ${b.nombre}${b.puesto ? ` (${b.puesto})` : ''}: su último día ${b.dias < 0 ? 'fue' : 'es'} el ${fechaTexto(b.fecha)} (${cuando(b.dias)}).${pasos(n.pasosEgreso)}`)
      .join('\n')}`,
  );
}
if (n.ausencias.length) {
  partes.push(
    `Ausencias:\n${n.ausencias
      .map((a) => {
        const rango = a.desde === a.hasta ? `el ${fechaTexto(a.desde)}` : `del ${fechaTexto(a.desde)} al ${fechaTexto(a.hasta)} (${a.dias} días)`;
        const tareas = a.tareas.length
          ? ` Tiene ${plural(a.tareas.length, 'tarea', 'tareas')} para esos días (conviene reasignarla${a.tareas.length === 1 ? '' : 's'}):${pasos(a.tareas)}`
          : '';
        return `- ${a.nombre}: ${a.motivo ? `${a.motivo.toLowerCase()} ` : 'no va a estar '}${rango}.${tareas}`;
      })
      .join('\n')}`,
  );
}

// Cómo quedaron las tareas (nodosTareas en comun.mjs).
const estado = estadoTareas();
let cierre = '';
if (n.tareas.length) {
  if (!config.pendientes) cierre = 'Si elegís tu planilla de pendientes en la configuración, anotamos cada paso como una tarea.';
  else if (estado.fallaron) cierre = 'No pudimos anotar los pasos en tu planilla de pendientes (revisá el link y los permisos): quedan en este mail.';
  else cierre = `Anotamos ${plural(n.tareas.length, 'tarea', 'tareas')} en tu planilla de pendientes.`;
}

const cantidad = n.altas.length + n.bajas.length + n.ausencias.length;
return [
  {
    json: {
      nada: false,
      asunto: `Tu equipo: ${[
        n.altas.length && plural(n.altas.length, 'ingreso', 'ingresos'),
        n.bajas.length && plural(n.bajas.length, 'egreso', 'egresos'),
        n.ausencias.length && plural(n.ausencias.length, 'ausencia', 'ausencias'),
      ]
        .filter(Boolean)
        .join(', ')}`,
      texto: `Hola:\n\n${partes.join('\n\n')}${cierre ? `\n\n${cierre}` : ''}${config.empresa ? `\n\n${config.empresa}` : ''}`,
      cantidad,
      claves: [...n.altas, ...n.bajas, ...n.ausencias].map((x) => x.clave).join(','),
      tareasAnotadas: estado.anotadas,
      tareasFallaron: estado.fallaron,
    },
  },
];
