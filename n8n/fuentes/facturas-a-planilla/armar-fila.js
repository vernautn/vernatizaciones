// La fila para la planilla de gastos, siguiendo los títulos de sus columnas.
// Si la planilla está vacía, la primera factura agrega también los títulos.
const MODELO = ['Fecha de carga', 'Proveedor', 'CUIT', 'Comprobante', 'Fecha', 'Vencimiento', 'Monto', 'PDF'];
// Nombres de columna que se aceptan (sin mayúsculas ni tildes).
const ALIAS = {
  fechaCarga: ['fecha de carga', 'cargada', 'cargado', 'fecha carga'],
  proveedor: ['proveedor', 'emisor', 'razon social'],
  cuit: ['cuit', 'cuit proveedor'],
  comprobante: ['comprobante', 'numero', 'nro', 'n°', 'factura', 'tipo y numero'],
  fecha: ['fecha', 'fecha de emision', 'emision', 'fecha factura'],
  vencimiento: ['vencimiento', 'vence', 'fecha de vencimiento'],
  monto: ['monto', 'total', 'importe'],
  moneda: ['moneda'],
  pdf: ['pdf', 'archivo', 'link', 'factura pdf'],
  asunto: ['asunto', 'mail'],
};
const normalizar = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const { pdf, ...contexto } = $('Datos de la factura').item.json;
const { factura } = contexto;
const link = `https://drive.google.com/file/d/${$json.id}/view`;
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
const valores = {
  fechaCarga: hoy,
  proveedor: factura.proveedor,
  cuit: factura.cuit,
  comprobante: factura.comprobante,
  fecha: factura.fecha,
  vencimiento: factura.vencimiento,
  monto: factura.monto,
  moneda: factura.moneda,
  pdf: link,
  asunto: contexto.asunto,
};
const columna = (titulo) => Object.keys(ALIAS).find((clave) => ALIAS[clave].includes(normalizar(titulo)));
// Se carga «como si lo escribiera el usuario» (para que fechas y montos sean
// fechas y números): un texto del PDF que empiece con =, +, - o @ se tomaría
// como fórmula. El apóstrofo adelante lo deja como texto.
const comoTexto = (valor) => (typeof valor === 'string' && /^[=+\-@]/.test(valor) ? `'${valor}` : valor);

const vacia = contexto.encabezados.length === 0;
// Si los títulos no se parecen a ninguno conocido, se carga en el orden de la planilla modelo.
const reconocidos = contexto.encabezados.filter((t) => columna(t)).length;
const titulos = vacia || reconocidos < 2 ? MODELO : contexto.encabezados;
const fila = titulos.map((titulo) => comoTexto(valores[columna(titulo)] ?? ''));

return {
  json: {
    ...contexto,
    link,
    cuerpo: { values: vacia && $itemIndex === 0 ? [MODELO, fila] : [fila] },
  },
};
