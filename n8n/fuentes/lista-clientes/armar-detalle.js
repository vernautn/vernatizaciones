// @incluir planillas
// Lo que se anota en el Historial: solo si hubo cambios (corre cada hora) o si
// se disparó a mano.
const r = $('Calcular los cambios').first().json;
const partes = [];
if (r.nuevos) partes.push(plural(r.nuevos, 'cliente nuevo', 'clientes nuevos'));
if (r.actualizados) partes.push(plural(r.actualizados, 'cliente actualizado', 'clientes actualizados'));
const detalle = partes.length
  ? `Lista de clientes al día: ${partes.join(' y ')}. En total, ${plural(r.total, 'cliente', 'clientes')}.`
  : `Tu lista de clientes ya estaba al día (${plural(r.total, 'cliente', 'clientes')}).`;
const registrar = partes.length > 0 || $('Ejecutar ahora').isExecuted;
return [{ json: { resultado: 'ok', detalle, registrar } }];
