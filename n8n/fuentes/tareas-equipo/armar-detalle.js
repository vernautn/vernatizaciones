// @incluir planillas
// @incluir celdas
// Lo que se anota en el Historial, solo si pasó algo (se repartieron tareas,
// salió algún mail, algo falló) o si la dispararon a mano. Las claves se
// marcan solo para los mails que salieron.
const { asignadas, abiertas, hayQueAnotar, aMano } = $('Qué hacer').first().json;
const armados = $('Un mail por persona').isExecuted ? $('Un mail por persona').all().map((i) => i.json).filter((m) => !m.nada) : [];
const enviados = $('Mandar los avisos').isExecuted ? $('Mandar los avisos').all().map((i) => i.json) : [];
const salieron = armados.filter((_, i) => enviados[i] && !enviados[i].error);
const fallaron = armados.length - salieron.length;
const falloElReparto = hayQueAnotar && $('Anotar los responsables').isExecuted && Boolean($('Anotar los responsables').first().json.error);

const partes = [];
if (hayQueAnotar && !falloElReparto) partes.push(`Repartimos ${plural(asignadas, 'tarea', 'tareas')} según tus reglas.`);
const de = (tipo) => salieron.filter((m) => m.tipo === tipo);
const conNuevas = salieron.filter((m) => m.tareasNuevas > 0);
const tareasNuevas = conNuevas.reduce((s, m) => s + m.tareasNuevas, 0);
if (tareasNuevas) partes.push(`Les avisamos ${plural(tareasNuevas, 'tarea nueva', 'tareas nuevas')} a ${enumerar(conNuevas.map((m) => m.para))}.`);
if (de('resumen').length) partes.push(`${de('resumen').length === 1 ? 'Le mandamos' : 'Les mandamos'} sus tareas del día a ${enumerar(de('resumen').map((m) => m.para))}.`);
if (de('vencidas').length) partes.push('Te mandamos las tareas vencidas.');
if (!partes.length) partes.push(`${plural(abiertas, 'tarea abierta', 'tareas abiertas')}: nada nuevo para repartir ni para avisar.`);
if (falloElReparto) partes.push('No pudimos anotar los responsables en tu planilla de pendientes: revisá que la cuenta de Google conectada pueda editarla.');
if (fallaron) partes.push(`No pudimos mandar ${plural(fallaron, 'aviso', 'avisos')}: lo volvemos a intentar en la próxima vuelta.`);

const error = falloElReparto || fallaron > 0;
return [
  {
    json: {
      registrar: aMano || error || hayQueAnotar || salieron.length > 0,
      resultado: error ? 'error' : 'ok',
      detalle: partes.join(' ').slice(0, 1900),
      claves: salieron.map((m) => m.claves).join(','),
    },
  },
];
