// @incluir comprobantes
// Los productos de la factura, para la planilla de precios de proveedores (si
// la elegiste): una fila por producto, siguiendo los títulos de sus columnas.
// Con eso, «Control de gastos» avisa cuando un proveedor sube un precio.
const MODELO = ['Fecha', 'Proveedor', 'CUIT', 'Comprobante', 'Producto', 'Cantidad', 'Precio unitario'];
const ALIAS = {
  fecha: ['fecha', 'fecha de la factura', 'emision'],
  proveedor: ['proveedor', 'emisor'],
  cuit: ['cuit'],
  comprobante: ['comprobante', 'factura', 'numero', 'nro'],
  producto: ['producto', 'articulo', 'descripcion', 'item', 'detalle'],
  cantidad: ['cantidad', 'unidades'],
  precio: ['precio unitario', 'precio', 'unitario', 'costo', 'precio de compra'],
};
const contexto = $('Armar la fila').item.json;
const { factura } = contexto;
const elegida = $('Elegir la pestaña de precios').isExecuted ? $('Elegir la pestaña de precios').first().json : null;
const sinPlanilla = !elegida;
const fallo = Boolean(elegida?.error) || ($('Leer los títulos de precios').isExecuted && Boolean($('Leer los títulos de precios').first().json.error));
const items = factura.items ?? [];
if (sinPlanilla || fallo || items.length === 0) {
  return { json: { ...contexto, hayPrecios: false, preciosFallaron: !sinPlanilla && fallo && items.length > 0, precios: 0 } };
}

const encabezados = ($('Leer los títulos de precios').first().json.values?.[0] ?? []).map(String);
const columna = (titulo) => Object.keys(ALIAS).find((c) => ALIAS[c].includes(sinTildes(titulo)));
const reconocidos = encabezados.filter((t) => columna(t)).length;
const vacia = encabezados.length === 0;
const titulos = vacia || reconocidos < 2 ? MODELO : encabezados;
const comoTexto = (v) => (typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : v);
const filas = items.map((x) => {
  const valores = {
    fecha: factura.fecha || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date()),
    proveedor: factura.proveedor,
    cuit: factura.cuit,
    comprobante: factura.comprobante,
    producto: x.producto,
    cantidad: x.cantidad ?? '',
    precio: x.precio,
  };
  return titulos.map((t) => comoTexto(valores[columna(t)] ?? ''));
});
// Si la planilla está vacía, los títulos van con la primera factura que tenga productos.
const primera = vacia && !$('Armar la fila').all().slice(0, $itemIndex).some((x) => (x.json.factura?.items ?? []).length > 0);
return {
  json: {
    ...contexto,
    hayPrecios: true,
    preciosFallaron: false,
    precios: filas.length,
    hojaPrecios: elegida.hoja,
    cuerpoPrecios: { values: primera ? [MODELO, ...filas] : filas },
  },
};
