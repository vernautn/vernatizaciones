// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir presupuestos
// La rentabilidad de cada producto en el último mes completo: lo vendido
// (planilla de ventas) contra lo que cuesta (planilla de costos, por ejemplo
// la de stock con «Costo»). Por producto: unidades, ventas, costo y margen.
// Si una venta tiene varios productos y un solo monto, el monto se reparte
// según el costo de cada uno (o la cantidad, si falta algún costo): es una
// estimación y el reporte lo dice. Lo vendido sin costo cargado va aparte.
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const respuestas = $input.all().map((i) => i.json);
const leida = (papel) => respuestas[pedidos.findIndex((p) => p.papel === papel)];

// El último mes completo (si se dispara el 1, el anterior).
const [anio, mes] = hoyISO().split('-').map(Number);
const mesAnt = mes === 1 ? 12 : mes - 1;
const anioAnt = mes === 1 ? anio - 1 : anio;
const desde = `${anioAnt}-${String(mesAnt).padStart(2, '0')}-01`;
const hasta = sumarDias(`${anio}-${String(mes).padStart(2, '0')}-01`, -1);
const nombreMes = `${MESES[mesAnt - 1]} de ${anioAnt}`;

// --- Los costos ---
const hojaCostos = hojaDeGrilla(leida('costos'), config.gidCostos, [/costo/, /stock/, /precio/, /producto/]);
const filasCostos = hojaCostos ? filasDeGrilla(hojaCostos) : [];
const colC = columnas(filasCostos[0] ?? [], {
  producto: ['producto', 'articulo', 'descripcion', 'nombre', 'item'],
  costo: ['costo', 'costo unitario', 'precio de costo', 'precio de compra'],
});
if (colC.producto === undefined || colC.costo === undefined) {
  throw new Error('vz: La planilla de costos necesita las columnas «Producto» y «Costo».');
}
const costos = filasCostos
  .slice(1)
  .map((f) => ({ producto: texto(f[colC.producto]), precio: numero(f[colC.costo]) }))
  .filter((c) => c.producto && c.precio !== null)
  .map((c) => ({ ...c, clave: normalizar(c.producto) }));

// --- Las ventas del mes ---
const hojaVentas = hojaDeGrilla(leida('ventas'), config.gidVentas, [/venta/, /ingreso/]);
const filasVentas = hojaVentas ? filasDeGrilla(hojaVentas) : [];
const colV = columnas(filasVentas[0] ?? [], {
  fecha: ['fecha', 'dia', 'fecha de venta', 'fecha de pago'],
  producto: ['producto', 'productos', 'articulo', 'item', 'detalle', 'descripcion', 'concepto'],
  cantidad: ['cantidad', 'unidades', 'cant'],
  monto: ['monto', 'importe', 'total', 'precio'],
});
const faltan = [['fecha', '«Fecha»'], ['producto', '«Producto» o «Detalle»'], ['monto', '«Monto»']].filter(([k]) => colV[k] === undefined);
if (faltan.length) throw new Error(`vz: En tu planilla de ventas falta ${enumerar(faltan.map(([, t]) => t))}.`);

const productos = new Map();
const sinCosto = new Map();
let ventasDelMes = 0;
let totalVendido = 0;
let estimadas = 0;
for (const f of filasVentas.slice(1)) {
  const fecha = fechaISO(f[colV.fecha]);
  if (!fecha || fecha < desde || fecha > hasta) continue;
  const monto = numero(f[colV.monto]);
  if (monto === null) continue;
  ventasDelMes++;
  totalVendido += monto;
  const cant = colV.cantidad === undefined ? null : numero(f[colV.cantidad]);
  const lineas = cant !== null ? [{ cantidad: cant, producto: texto(f[colV.producto]) }] : leerDetalle(f[colV.producto]);
  if (!lineas.length) continue;
  const conCosto = lineas.map((l) => ({ ...l, item: precioDe(l.producto, costos) }));
  // Cómo se reparte el monto entre las líneas: por costo (si todas lo tienen) o por cantidad.
  const pesoTotal = conCosto.every((l) => l.item) ? conCosto.reduce((s, l) => s + l.item.precio * l.cantidad, 0) : 0;
  const cantTotal = conCosto.reduce((s, l) => s + l.cantidad, 0) || 1;
  if (conCosto.length > 1) estimadas++;
  for (const l of conCosto) {
    const parte = conCosto.length === 1 ? monto : pesoTotal ? (monto * l.item.precio * l.cantidad) / pesoTotal : (monto * l.cantidad) / cantTotal;
    if (!l.item) {
      const k = normalizar(l.producto);
      const s = sinCosto.get(k) ?? { producto: l.producto, unidades: 0, ventas: 0 };
      s.unidades += l.cantidad;
      s.ventas += parte;
      sinCosto.set(k, s);
      continue;
    }
    const p = productos.get(l.item.clave) ?? { producto: l.item.producto, unidades: 0, ventas: 0, costo: 0 };
    p.unidades += l.cantidad;
    p.ventas += parte;
    p.costo += l.item.precio * l.cantidad;
    productos.set(l.item.clave, p);
  }
}

const redondo = (n) => Math.round(n * 100) / 100;
const lista = [...productos.values()].map((p) => ({
  ...p,
  ventas: redondo(p.ventas),
  costo: redondo(p.costo),
  margen: redondo(p.ventas - p.costo),
  porcentaje: p.ventas > 0 ? Math.round(((p.ventas - p.costo) / p.ventas) * 1000) / 10 : null,
}));
const total = lista.reduce((t, p) => ({ ventas: t.ventas + p.ventas, costo: t.costo + p.costo }), { ventas: 0, costo: 0 });
const margenTotal = redondo(total.ventas - total.costo);
const porcentajeTotal = total.ventas > 0 ? Math.round((margenTotal / total.ventas) * 1000) / 10 : null;
const pct = (n) => (n === null ? '—' : `${n.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`);
const fila = (p) =>
  `• ${p.producto}: ${p.unidades.toLocaleString('es-AR')} u. · vendiste ${pesos(p.ventas)} · costo ${pesos(p.costo)} · ${p.margen < 0 ? `pérdida ${pesos(-p.margen)}` : `ganancia ${pesos(p.margen)}`} (${pct(p.porcentaje)})`;

const masGanancia = [...lista].sort((a, b) => b.margen - a.margen).slice(0, 5);
const bajoCosto = lista.filter((p) => p.margen < 0).sort((a, b) => a.margen - b.margen);
const margenBajo = lista
  .filter((p) => p.margen >= 0 && p.porcentaje !== null && p.porcentaje < Number(config.margenMinimo || 20))
  .sort((a, b) => a.porcentaje - b.porcentaje)
  .slice(0, 5);
const sinCostoLista = [...sinCosto.values()].sort((a, b) => b.ventas - a.ventas);

const hayVentas = ventasDelMes > 0;
const cuerpo = [
  'Hola:',
  '',
  `La rentabilidad de tus productos en ${nombreMes} (${plural(ventasDelMes, 'venta', 'ventas')}, ${pesos(redondo(totalVendido))} en total):`,
  '',
  lista.length
    ? `Con costo cargado: vendiste ${pesos(redondo(total.ventas))}, te costó ${pesos(redondo(total.costo))} y ${margenTotal < 0 ? `perdiste ${pesos(-margenTotal)}` : `ganaste ${pesos(margenTotal)}`} (${pct(porcentajeTotal)}).`
    : 'Ninguno de los productos vendidos tiene costo en tu planilla de costos.',
  ...(masGanancia.length ? ['', 'Los que más ganancia te dejaron:', ...masGanancia.map(fila)] : []),
  ...(bajoCosto.length ? ['', '⚠ Vendidos por debajo del costo:', ...bajoCosto.map(fila)] : []),
  ...(margenBajo.length ? ['', `Con margen bajo (menos del ${Number(config.margenMinimo || 20)}%):`, ...margenBajo.map(fila)] : []),
  ...(sinCostoLista.length
    ? [
        '',
        `Sin costo cargado (no entran en la cuenta): ${sinCostoLista.slice(0, 10).map((s) => `${s.producto} (${pesos(redondo(s.ventas))})`).join(', ')}${sinCostoLista.length > 10 ? ` y ${sinCostoLista.length - 10} más` : ''}.`,
      ]
    : []),
  ...(estimadas ? ['', `${plural(estimadas, 'venta tenía', 'ventas tenían')} varios productos con un solo monto: lo repartimos según el costo de cada uno (es una estimación).`] : []),
  '',
  'El costo es el de hoy en tu planilla: si cambió durante el mes, la ganancia es aproximada.',
].join('\n');

return [
  {
    json: {
      hayVentas,
      asunto: `Rentabilidad por producto: ${nombreMes}`,
      texto: cuerpo,
      resultado: 'ok',
      detalle: hayVentas
        ? `Rentabilidad de ${nombreMes}: ${plural(lista.length, 'producto', 'productos')} con costo, ganancia ${pesos(margenTotal)} (${pct(porcentajeTotal)}).${bajoCosto.length ? ` ${plural(bajoCosto.length, 'producto se vendió', 'productos se vendieron')} por debajo del costo.` : ''}${sinCostoLista.length ? ` ${plural(sinCostoLista.length, 'producto no tiene', 'productos no tienen')} costo.` : ''}`
        : `No hubo ventas en ${nombreMes}: no te mandamos el reporte.`,
      productos: lista.length,
      bajoCosto: bajoCosto.length,
      sinCosto: sinCostoLista.length,
    },
  },
];
