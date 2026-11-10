// @incluir gastos
// La fila para la planilla de gastos, siguiendo los títulos de sus columnas
// (ver «Columnas de la planilla»). Si la planilla está vacía, la primera
// factura agrega también los títulos.
const { pdf, ...contexto } = $('Datos de la factura').item.json;
const { factura } = contexto;
const link = `https://drive.google.com/file/d/${$json.id}/view`;
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
const valores = {
  fechaCarga: hoy,
  proveedor: factura.proveedor,
  cuit: factura.cuit,
  comprobante: factura.comprobante,
  categoria: factura.categoria,
  fecha: factura.fecha,
  vencimiento: factura.vencimiento,
  monto: factura.monto,
  moneda: factura.moneda,
  pdf: link,
  asunto: contexto.asunto,
};
// Se carga «como si lo escribiera el usuario» (para que fechas y montos sean
// fechas y números): un texto del PDF que empiece con =, +, - o @ se tomaría
// como fórmula. El apóstrofo adelante lo deja como texto.
const comoTexto = (valor) => (typeof valor === 'string' && /^[=+\-@]/.test(valor) ? `'${valor}` : valor);

const vacia = contexto.encabezados.length === 0;
const titulos = vacia ? MODELO_GASTOS : contexto.encabezados;
const fila = titulos.map((titulo) => comoTexto(valores[columnaGasto(titulo)] ?? ''));

return {
  json: {
    ...contexto,
    link,
    cuerpo: { values: vacia && $itemIndex === 0 ? [MODELO_GASTOS, fila] : [fila] },
  },
};
