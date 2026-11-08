// @incluir planillas
// Lo que se anota en el Historial: solo si hubo cambios (corre cada hora) o si
// se disparó a mano.
const r = $('Calcular los cambios').first().json;
const partes = [];
if (r.nuevos) partes.push(plural(r.nuevos, 'cliente nuevo', 'clientes nuevos'));
if (r.actualizados) partes.push(plural(r.actualizados, 'cliente actualizado', 'clientes actualizados'));
let detalle = partes.length
  ? `Lista de clientes al día: ${partes.join(' y ')}. En total, ${plural(r.total, 'cliente', 'clientes')}.`
  : `Tu lista de clientes ya estaba al día (${plural(r.total, 'cliente', 'clientes')}).`;
// Los repetidos que ya estaban en la lista: se cuentan cuando se anota algo (no se borra ni se junta nada solo).
const duplicados = r.duplicados ?? [];
if (duplicados.length) {
  const ejemplos = duplicados.slice(0, 3).map((d) => `filas ${d.otra} y ${d.fila}: ${d.motivo}`).join('; ');
  detalle += ` Hay ${plural(duplicados.length, 'posible duplicado', 'posibles duplicados')} en la lista (${ejemplos}${duplicados.length > 3 ? '; …' : ''}): revisalos y juntalos a mano.`;
}
// Se anota si cambió algo, si se disparó a mano o si aparecieron repetidos nuevos para marcar.
const registrar = partes.length > 0 || (r.duplicadosAnotados ?? 0) > 0 || $('Ejecutar ahora').isExecuted;
return [{ json: { resultado: 'ok', detalle, registrar } }];
