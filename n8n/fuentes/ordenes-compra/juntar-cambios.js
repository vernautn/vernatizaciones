// @incluir planillas
// @incluir celdas
// Todo lo que se anota en la planilla de órdenes en esta vuelta, en un solo
// pedido: los N° que faltaban, las que no se pudieron mandar («Revisar» con
// el motivo), las que salieron al proveedor (o ya habían salido en otra
// vuelta) como «Enviada», y los borradores del día (una sola vez por día).
const plan = $('Qué hacer').first().json;
const r = $('Resultado de los envíos').first().json;
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
const filtro = $('Filtrar los ya avisados');
const nuevas = new Set(filtro.isExecuted ? (filtro.first().json.nuevas ?? []).map(String) : []);
const salieron = new Set(r.enviados.map((m) => m.clave));
const { hoja, columnas: col } = plan;
const data = [...plan.cambios];
for (const a of plan.avisos) {
  if (!salieron.has(a.clave) && !(filtro.isExecuted && !nuevas.has(a.clave))) continue;
  data.push(
    celda(hoja, a.fila, col.estado, 'Enviada'),
    celda(hoja, a.fila, col.enviada, hoy),
    celda(hoja, a.fila, col.llega, a.llega),
    celda(hoja, a.fila, col.mail, a.mail),
  );
}
const conBorradores = Boolean(plan.claveBorradores) && nuevas.has(plan.claveBorradores);
if (conBorradores) {
  for (const b of plan.borradores) {
    data.push(
      celda(hoja, b.fila, col.numero, b.numero),
      celda(hoja, b.fila, col.fecha, hoy),
      celda(hoja, b.fila, col.proveedor, seguro(b.proveedor)),
      celda(hoja, b.fila, col.mail, b.mail),
      celda(hoja, b.fila, col.detalle, seguro(b.detalle)),
      celda(hoja, b.fila, col.estado, 'Revisar'),
      celda(hoja, b.fila, col.comentario, seguro(b.comentario.slice(0, 1500))),
      ...(b.total !== null ? [celda(hoja, b.fila, col.total, b.total)] : []),
    );
  }
}
const todo = data.length ? [...plan.nuevas, ...data] : [];
return [{ json: { hayQueAnotar: todo.length > 0, cuerpo: { valueInputOption: 'USER_ENTERED', data: todo }, conBorradores } }];
