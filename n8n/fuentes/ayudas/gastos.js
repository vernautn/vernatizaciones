// --- La planilla de gastos (n8n/fuentes/ayudas/gastos.js; no depende de otras ayudas) ---
// La que llena «Facturas recibidas a planilla» y leen Vencimientos, Control de
// gastos y Pagos a proveedores. Nombres de columna que se aceptan (sin
// mayúsculas ni tildes).
const MODELO_GASTOS = ['Fecha de carga', 'Proveedor', 'CUIT', 'Comprobante', 'Fecha', 'Vencimiento', 'Monto', 'PDF', 'Categoría'];
const ALIAS_GASTOS = {
  fechaCarga: ['fecha de carga', 'cargada', 'cargado', 'fecha carga'],
  proveedor: ['proveedor', 'emisor', 'razon social'],
  cuit: ['cuit', 'cuit proveedor'],
  comprobante: ['comprobante', 'numero', 'nro', 'n°', 'factura', 'tipo y numero'],
  categoria: ['categoria', 'rubro', 'tipo de gasto', 'clasificacion'],
  fecha: ['fecha', 'fecha de emision', 'emision', 'fecha factura'],
  vencimiento: ['vencimiento', 'vence', 'fecha de vencimiento'],
  monto: ['monto', 'total', 'importe'],
  moneda: ['moneda'],
  pdf: ['pdf', 'archivo', 'link', 'factura pdf'],
  asunto: ['asunto', 'mail'],
};
const tituloNormal = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
/** Qué dato va en una columna de la planilla de gastos (o undefined). */
const columnaGasto = (titulo) => Object.keys(ALIAS_GASTOS).find((clave) => ALIAS_GASTOS[clave].includes(tituloNormal(titulo)));
// --- Fin de la planilla de gastos ---
