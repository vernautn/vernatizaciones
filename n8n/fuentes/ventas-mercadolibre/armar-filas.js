// @incluir planillas
// @incluir grilla
// @incluir celdas
// Las filas para la planilla de ventas, siguiendo los títulos de sus columnas
// (los mismos que usa «Pago de Mercado Pago → venta registrada»). Si la pestaña
// está vacía, la primera fila lleva los títulos de la planilla modelo. Los
// textos que vienen de Mercado Libre nunca quedan como fórmula.
const MODELO = ['Fecha', 'Cliente', 'Detalle', 'Monto', 'Medio de pago', 'N° de operación'];
const ALIAS = {
  fecha: ['fecha', 'dia', 'fecha de pago', 'fecha de venta'],
  cliente: ['cliente', 'comprador', 'pagador', 'nombre'],
  detalle: ['detalle', 'descripcion', 'concepto', 'producto', 'productos'],
  monto: ['monto', 'importe', 'total', 'precio'],
  medio: ['medio de pago', 'medio', 'forma de pago', 'canal', 'origen'],
  operacion: ['n° de operacion', 'nº de operacion', 'numero de operacion', 'nro de operacion', 'operacion', 'n° de venta', 'numero de venta', 'n° de orden', 'orden'],
};
const config = $('Datos de la configuración').first().json;
const { ventas } = $('Ventas para cargar').first().json;
const hoja = hojaDeGrilla($input.first().json, config.gid, [/venta/, /ingreso/]);
if (!hoja) throw new Error('vz: No encontramos ninguna pestaña en tu planilla de ventas.');
const encabezados = (filasDeGrilla(hoja)[0] ?? []).map((t) => texto(t));

const columna = (titulo) => Object.keys(ALIAS).find((clave) => ALIAS[clave].includes(normalizar(titulo)));
const vacia = encabezados.filter(Boolean).length === 0;
const reconocidos = encabezados.filter((t) => columna(t)).length;
const titulos = vacia || reconocidos < 2 ? MODELO : encabezados;

const valor = (v, clave) =>
  ({
    fecha: v.fecha,
    cliente: seguro(v.cliente),
    detalle: seguro(v.detalle),
    monto: v.monto,
    medio: 'Mercado Libre',
    operacion: `'${v.id}`,
  })[clave] ?? '';
const filas = ventas.map((v) => titulos.map((t) => valor(v, columna(t))));

return [
  {
    json: {
      hoja: rangoHoja(hoja.properties.title),
      cuerpo: { values: vacia ? [MODELO, ...filas] : filas },
      ids: [...new Set(ventas.flatMap((v) => v.articulos.map((a) => a.id)).filter(Boolean))].slice(0, 20).join(','),
    },
  },
];
