// Todo lo que se anota en la planilla en esta vuelta, en un solo pedido
// (values:batchUpdate, celda por celda). La primera vez que se anota algo,
// también los títulos de las columnas que faltaban.
const plan = $('Qué hacer').first().json;
const data = [
  ...plan.cambios,
  ...$('Links creados').first().json.cambios,
  ...$('Pagos encontrados').first().json.cambios,
];
const todo = data.length ? [...plan.nuevas, ...data] : [];
return [{ json: { hayQueAnotar: todo.length > 0, cuerpo: { valueInputOption: 'USER_ENTERED', data: todo } } }];
