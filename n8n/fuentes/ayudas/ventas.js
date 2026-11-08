// --- Ventas de una planilla (n8n/fuentes/ayudas/ventas.js) ---
// Usa las ayudas de planillas: va después de «// @incluir planillas».
const ALIAS_VENTAS = {
  fecha: ['fecha', 'dia', 'fecha de venta', 'fecha de pago'],
  cliente: ['cliente', 'nombre', 'comprador', 'pagador'],
  mail: ['mail', 'email', 'e-mail', 'mail del cliente', 'correo'],
  producto: ['producto', 'productos', 'articulo', 'item', 'detalle', 'descripcion', 'concepto'],
  monto: ['monto', 'importe', 'total', 'precio'],
};
const ANONIMO_VENTAS = /^(|consumidor final|cliente de mercado pago|cliente|varios|mostrador)$/;

/** El producto de una celda, sin la cantidad adelante: «4 sillas» → «sillas», «x2 Pipeta» → «Pipeta». */
const productoDe = (v) =>
  texto(v)
    .replace(/^\s*(x\s*\d+|\d+\s*(x|u|un|unid|unidades)?\.?)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Las ventas de la planilla (los valores, con los títulos en la primera fila):
 * [{ fecha, cliente, mail, id, producto, claveProducto, monto }]. id es el
 * mail del cliente o, si no tiene, su nombre normalizado. Las ventas sin fecha,
 * futuras o a «Consumidor final» (sin mail) quedan afuera. Con conProducto,
 * también las que no dicen qué se vendió.
 */
function leerVentas(filas, { conProducto = false } = {}) {
  const col = columnas(filas[0] ?? [], ALIAS_VENTAS);
  const faltan = [['fecha', '«Fecha»'], ['cliente', '«Cliente»'], ...(conProducto ? [['producto', '«Producto» o «Detalle»']] : [])];
  for (const [c, nombre] of faltan) {
    if (col[c] === undefined) {
      throw new Error(`vz: En tu planilla de ventas falta la columna ${nombre}. Fijate en la planilla modelo qué columnas lleva.`);
    }
  }
  const hoy = hoyISO();
  const ventas = [];
  for (const fila of filas.slice(1)) {
    const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
    const fecha = fechaISO(celda('fecha'));
    const cliente = texto(celda('cliente'));
    const mail = texto(celda('mail')).toLowerCase();
    if (!fecha || fecha > hoy || (ANONIMO_VENTAS.test(normalizar(cliente)) && !mailValido(mail))) continue;
    const producto = productoDe(celda('producto'));
    if (conProducto && !producto) continue;
    ventas.push({
      fecha,
      cliente,
      mail: mailValido(mail) ? mail : '',
      id: mailValido(mail) ? mail : normalizar(cliente),
      producto,
      claveProducto: normalizar(producto),
      monto: numero(celda('monto')) ?? 0,
    });
  }
  return ventas;
}
// --- Fin de las ventas ---
