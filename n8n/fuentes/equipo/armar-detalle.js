// @incluir planillas
// @incluir celdas
// Lo que se anota en el Historial. Las claves se marcan solo para lo que se
// avisó (si un mail no salió, mañana se vuelve a intentar).
const todo = $('Qué pasa').first().json;
const aviso = $('Armar el aviso').isExecuted ? $('Armar el aviso').first().json : { nada: true };
const fallo = (nodo) => $(nodo).isExecuted && Boolean($(nodo).first().json.error);
const errores = [];
const partes = [];
const claves = [];

if (aviso.nada) {
  partes.push(`Revisamos tu equipo (${plural(todo.personas, 'persona', 'personas')}): sin novedades.`);
} else if (fallo('Avisarte')) {
  errores.push('No pudimos mandarte las novedades de tu equipo: lo volvemos a intentar mañana.');
} else {
  const n = $('Qué anotar').first().json;
  const que = [
    n.altas.length && `${n.altas.length === 1 ? 'el ingreso' : 'los ingresos'} de ${enumerar(n.altas.map((a) => a.nombre))}`,
    n.bajas.length && `${n.bajas.length === 1 ? 'el egreso' : 'los egresos'} de ${enumerar(n.bajas.map((b) => b.nombre))}`,
    n.ausencias.length && `${n.ausencias.length === 1 ? 'la ausencia' : 'las ausencias'} de ${enumerar(n.ausencias.map((a) => a.nombre))}`,
  ].filter(Boolean);
  partes.push(`Te avisamos ${enumerar(que)}.`);
  if (aviso.tareasAnotadas) partes.push(`Anotamos ${plural(aviso.tareasAnotadas, 'tarea', 'tareas')} en tu planilla de pendientes.`);
  if (aviso.tareasFallaron) errores.push('No pudimos anotar los pasos en tu planilla de pendientes (van en el mail): revisá el link y que la cuenta de Google conectada pueda editarla.');
  claves.push(aviso.claves);
}

// Las bienvenidas: emparejadas por orden con lo que se mandó.
const bienvenidas = $('Bienvenidas').isExecuted ? $('Bienvenidas').all().map((i) => i.json).filter((b) => !b.nada) : [];
const enviadas = $('Mandar las bienvenidas').isExecuted ? $('Mandar las bienvenidas').all().map((i) => i.json) : [];
const salieron = bienvenidas.filter((_, i) => enviadas[i] && !enviadas[i].error);
if (salieron.length) {
  partes.push(`Le mandamos la bienvenida a ${enumerar(salieron.map((b) => b.nombre))}.`);
  claves.push(...salieron.map((b) => b.clave));
}
if (bienvenidas.length > salieron.length) errores.push('No pudimos mandar algún mail de bienvenida: lo volvemos a intentar mañana.');

return [{ json: { resultado: errores.length ? 'error' : 'ok', detalle: [...partes, ...errores].join(' ').slice(0, 1900), claves: claves.filter(Boolean).join(',') } }];
