// @incluir planillas
// Las facturas de proveedores que vencen hoy o en los próximos «días antes», y
// las vencidas que no están marcadas como pagadas. Si la planilla no tiene
// columna «Estado», de las vencidas solo se avisan las de la última semana
// (no hay forma de saber si ya se pagaron).
const config = $('Datos de la configuración').first().json;
const filas = $input.first().json.values ?? [];
const col = columnas(filas[0], {
  proveedor: ['proveedor', 'emisor', 'razon social'],
  comprobante: ['comprobante', 'numero', 'nro', 'n°', 'factura', 'tipo y numero'],
  vencimiento: ['vencimiento', 'vence', 'fecha de vencimiento'],
  monto: ['monto', 'total', 'importe'],
  estado: ['estado', 'pagada', 'pagado'],
  pdf: ['pdf', 'archivo', 'link', 'factura pdf'],
});
if (col.vencimiento === undefined) {
  throw new Error('vz: En tu planilla de gastos falta la columna «Vencimiento». Fijate en la planilla modelo qué columnas lleva.');
}

const hoy = hoyISO();
const diasAntes = Math.max(1, Number(config.diasAntes) || 3);
const limite = sumarDias(hoy, diasAntes);
const conEstado = col.estado !== undefined;
// Las pagadas y las que no se van a pagar («Rechazada» en «Pagos a proveedores», anuladas).
const PAGADA = /^(pagad|pago|abonad|cancelad|saldad|rechazad|anulad|no pagar|si$|ok$)/;

let revisadas = 0;
const vencidas = [];
const deHoy = [];
const proximas = [];
for (const fila of filas.slice(1)) {
  const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
  const vto = fechaISO(celda('vencimiento'));
  if (!vto) continue;
  revisadas++;
  if (PAGADA.test(normalizar(celda('estado')))) continue;
  const factura = {
    proveedor: texto(celda('proveedor')) || 'Proveedor sin nombre',
    comprobante: texto(celda('comprobante')),
    vto,
    monto: numero(celda('monto')),
    pdf: texto(celda('pdf')),
  };
  if (vto < hoy && diasEntre(vto, hoy) <= (conEstado ? 60 : 7)) vencidas.push(factura);
  else if (vto === hoy) deHoy.push(factura);
  else if (vto > hoy && vto <= limite) proximas.push(factura);
}
const porFecha = (a, b) => a.vto.localeCompare(b.vto);
[vencidas, deHoy, proximas].forEach((l) => l.sort(porFecha));

const linea = (f) =>
  `• ${f.proveedor}${f.comprobante ? ` — ${f.comprobante}` : ''}` +
  `${f.monto !== null ? ` — ${pesos(f.monto)}` : ''} — vence el ${fechaTexto(f.vto)}${f.pdf.startsWith('http') ? `\n  ${f.pdf}` : ''}`;
const total = (l) => l.reduce((s, f) => s + (f.monto ?? 0), 0);
const seccion = (titulo, l) => (l.length ? [`${titulo} (${pesos(total(l))}):`, ...l.map(linea), ''] : []);

const cantidad = vencidas.length + deHoy.length + proximas.length;
const asunto = deHoy.length
  ? `Hoy vence${deHoy.length > 1 ? 'n' : ''} ${plural(deHoy.length, 'factura', 'facturas')} de proveedores`
  : `${plural(cantidad, 'factura', 'facturas')} de proveedores por pagar`;
const cuerpo = [
  ...seccion('Vencen hoy', deHoy),
  ...seccion(`Vencen en los próximos ${diasAntes} días`, proximas),
  ...seccion(conEstado ? 'Vencidas sin marcar como pagadas' : 'Vencidas en la última semana', vencidas),
  conEstado
    ? 'Cuando pagues una, marcala «Pagada» en la columna Estado de la planilla y no te la volvemos a avisar.'
    : 'Si sumás una columna «Estado» a la planilla y marcás «Pagada» las que ya pagaste, no te las volvemos a avisar.',
].join('\n');

return [
  {
    json: { revisadas, conEstado, diasAntes, vencidas: vencidas.length, hoy: deHoy.length, proximas: proximas.length, cantidad, asunto, texto: cuerpo },
  },
];
