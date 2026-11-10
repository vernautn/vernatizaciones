// --- Pagos a proveedores (n8n/fuentes/ayudas/pagos.js; va después de «planillas», «celdas», «gastos» y «comprobantes») ---
// Las facturas de la planilla de gastos y en qué está cada una:
// - «por-aprobar»: sin estado (o «Pendiente», «Para aprobar») y de al menos el monto que necesita aprobación;
// - «por-pagar»: «Aprobada», o sin estado y de menos de ese monto;
// - «pagada» y «rechazada»;
// - «otro»: un estado que no es nuestro (por ejemplo, «En disputa»): no se toca.
const ALIAS_PAGOS = {
  ...ALIAS_GASTOS,
  estado: ['estado'],
  aprobacion: ['aprobacion', 'aprobada por', 'aprobado por'],
  pagadaEl: ['pagada el', 'pagado el', 'fecha de pago'],
  medio: ['medio de pago', 'medio', 'forma de pago'],
  operacion: ['n° de operacion', 'nº de operacion', 'numero de operacion', 'nro de operacion', 'operacion', 'comprobante de pago'],
};
const COLUMNAS_PAGOS = [['estado', 'Estado'], ['aprobacion', 'Aprobación'], ['pagadaEl', 'Pagada el'], ['medio', 'Medio de pago'], ['operacion', 'N° de operación']];
/** Días hacia atrás que se miran (por vencimiento o fecha): lo más viejo se da por resuelto. */
const DIAS_PAGOS = 60;

function estadoDePago(valor) {
  const t = normalizar(valor);
  if (!t || ['pendiente', 'para aprobar', 'a aprobar', 'a pagar', 'por pagar', 'impaga', 'impago'].includes(t)) return 'pendiente';
  if (/^(pagad|pago|abonad|saldad|cancelad)/.test(t)) return 'pagada';
  if (/^(rechazad|anulad|no pagar)/.test(t)) return 'rechazada';
  if (/^aprobad/.test(t)) return 'aprobada';
  return 'otro';
}

/**
 * Las facturas de la planilla (valores con fechas como número de serie).
 * Devuelve { col, nuevas, facturas } con la fila, la clave («fila-huella») y la categoría.
 */
function facturasParaPagar(valores, montoAprobacion, hoy) {
  const encabezados = valores[0] ?? [];
  const { col, nuevas } = ubicarColumnas(encabezados, ALIAS_PAGOS, {
    obligatorias: [['proveedor', '«Proveedor»'], ['monto', '«Monto»']],
    agregables: COLUMNAS_PAGOS,
    planilla: 'gastos',
  });
  const dato = (f, k) => (col[k] === undefined || col[k] >= encabezados.length ? '' : f[col[k]]);
  const desde = sumarDias(hoy, -DIAS_PAGOS);
  const facturas = [];
  // La misma factura dos veces (aunque esté escrita distinto): la segunda lleva «repetidaDe», para no pagarla dos veces.
  const vistas = new Map();
  valores.slice(1).forEach((f, i) => {
    const proveedor = texto(dato(f, 'proveedor'));
    const monto = numero(dato(f, 'monto'));
    if (!proveedor || monto === null || monto <= 0) return;
    const comprobante = texto(dato(f, 'comprobante'));
    const vencimiento = fechaISO(dato(f, 'vencimiento'));
    const fecha = fechaISO(dato(f, 'fecha')) || fechaISO(dato(f, 'fechaCarga'));
    const estado = estadoDePago(dato(f, 'estado'));
    const aprobacion = texto(dato(f, 'aprobacion'));
    const pagadaEl = fechaISO(dato(f, 'pagadaEl'));
    const necesitaAprobacion = monto >= montoAprobacion;
    let categoria = 'otro';
    if (estado === 'pendiente') categoria = necesitaAprobacion ? 'por-aprobar' : 'por-pagar';
    else if (estado === 'aprobada') categoria = 'por-pagar';
    else if (estado === 'pagada' || estado === 'rechazada') categoria = estado;
    if (categoria === 'otro') return;
    // Lo viejo no se muestra: lo pendiente, por vencimiento o fecha; lo resuelto, si fue en el último mes.
    const referencia = vencimiento || fecha;
    if (categoria === 'pagada' || categoria === 'rechazada') {
      if ((pagadaEl || referencia || '') < sumarDias(hoy, -30)) return;
    } else if (referencia && referencia < desde) {
      return;
    }
    const huella = huellaTexto(`${proveedor}|${comprobante}|${monto}|${vencimiento}`);
    const claveFactura = claveComprobante({ cuit: dato(f, 'cuit'), proveedor, comprobante });
    const previa = claveFactura && vistas.get(`${claveFactura}|${monto}`);
    if (claveFactura && !previa && categoria !== 'rechazada') vistas.set(`${claveFactura}|${monto}`, i + 2);
    facturas.push({
      fila: i + 2,
      clave: `${i + 2}-${huella}`,
      huella,
      proveedor,
      comprobante,
      fecha,
      vencimiento,
      monto,
      pdf: texto(dato(f, 'pdf')),
      estado: categoria,
      aprobadaEnLaPlanilla: estado === 'aprobada' && !aprobacion && necesitaAprobacion,
      aprobacion,
      pagadaEl,
      medio: texto(dato(f, 'medio')),
      operacion: texto(dato(f, 'operacion')).replace(/^'/, ''),
      repetidaDe: categoria === 'por-aprobar' || categoria === 'por-pagar' ? previa || 0 : 0,
    });
  });
  facturas.sort((a, b) => (a.vencimiento || '9999').localeCompare(b.vencimiento || '9999') || a.fila - b.fila);
  return { col, nuevas, facturas };
}

/** «Inmobiliaria Centro · Factura C 0001-00000045 · $ 380.000 · vence el 10/11/2026 (hoy)». */
function lineaDePago(f, hoy) {
  let vence = '';
  if (f.vencimiento) {
    const d = diasEntre(hoy, f.vencimiento);
    vence = ` · ${d < 0 ? 'venció' : 'vence'} el ${fechaTexto(f.vencimiento)}${d === 0 ? ' (hoy)' : d === 1 ? ' (mañana)' : d < 0 ? ` (hace ${plural(-d, 'día', 'días')})` : ''}`;
  }
  const repetida = f.repetidaDe ? ` · ojo: parece la misma que la de la fila ${f.repetidaDe}` : '';
  return `- ${[f.proveedor, f.comprobante, pesos(f.monto)].filter(Boolean).join(' · ')}${vence}${repetida}`;
}
// --- Fin de los pagos a proveedores ---
