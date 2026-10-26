// @incluir planillas
// Las ventas de la semana pasada (lunes a domingo) contra la anterior: total,
// cantidad, ticket promedio, el mejor día, lo que más se vendió, los mejores
// clientes y los medios de pago.
const filas = $input.first().json.values ?? [];
const col = columnas(filas[0], {
  fecha: ['fecha', 'dia', 'fecha de venta', 'fecha de pago'],
  cliente: ['cliente', 'nombre', 'comprador', 'pagador'],
  detalle: ['detalle', 'descripcion', 'concepto', 'producto', 'productos'],
  monto: ['monto', 'importe', 'total', 'precio'],
  medio: ['medio de pago', 'medio', 'forma de pago'],
});
for (const [c, nombre] of [['fecha', '«Fecha»'], ['monto', '«Monto»']]) {
  if (col[c] === undefined) {
    throw new Error(`vz: En tu planilla de ventas falta la columna ${nombre}. Fijate en la planilla modelo qué columnas lleva.`);
  }
}

// La semana pasada: de lunes a domingo, en hora de Argentina.
const hoy = hoyISO();
const lunesEsta = sumarDias(hoy, -((new Date(`${hoy}T12:00:00Z`).getUTCDay() + 6) % 7));
const desde = sumarDias(lunesEsta, -7);
const hasta = sumarDias(lunesEsta, -1);
const desdeAnterior = sumarDias(desde, -7);

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const ANONIMO = /^(|consumidor final|cliente de mercado pago|varios|mostrador)$/;
const nuevaSemana = () => ({ total: 0, cantidad: 0, porDia: {}, detalles: {}, clientes: {}, medios: {} });
const semana = nuevaSemana();
const anterior = nuevaSemana();
const sumar = (mapa, k, monto) => {
  if (k) mapa[k] = (mapa[k] ?? 0) + monto;
};

for (const fila of filas.slice(1)) {
  const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
  const fecha = fechaISO(celda('fecha'));
  const monto = numero(celda('monto'));
  if (!fecha || monto === null || fecha < desdeAnterior || fecha > hasta) continue;
  const s = fecha >= desde ? semana : anterior;
  s.total += monto;
  s.cantidad++;
  sumar(s.porDia, fecha, monto);
  sumar(s.detalles, texto(celda('detalle')), monto);
  const cliente = texto(celda('cliente'));
  if (!ANONIMO.test(normalizar(cliente))) sumar(s.clientes, cliente, monto);
  // «Mercado Pago · tarjeta de crédito en 3 cuotas» cuenta como Mercado Pago.
  sumar(s.medios, texto(celda('medio')).split('·')[0].trim() || 'Sin dato', monto);
}

const redondo = (n) => Math.round(n * 100) / 100;
const mejores = (mapa, n) =>
  Object.entries(mapa)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([nombre, total]) => ({ nombre, total: redondo(total) }));
const variacion = anterior.total ? Math.round(((semana.total - anterior.total) / anterior.total) * 100) : null;
const mejorDia = mejores(semana.porDia, 1)[0];

const datos = {
  semana: `del ${fechaTexto(desde)} al ${fechaTexto(hasta)}`,
  total: redondo(semana.total),
  cantidad: semana.cantidad,
  ticket: semana.cantidad ? Math.round(semana.total / semana.cantidad) : 0,
  anterior: { total: redondo(anterior.total), cantidad: anterior.cantidad },
  variacion,
  mejorDia: mejorDia ? { dia: `${DIAS[new Date(`${mejorDia.nombre}T12:00:00Z`).getUTCDay()]} ${fechaTexto(mejorDia.nombre).slice(0, 5)}`, total: mejorDia.total } : null,
  masVendido: mejores(semana.detalles, 5),
  mejoresClientes: mejores(semana.clientes, 3),
  medios: mejores(semana.medios, 6).map((m) => ({ ...m, porcentaje: semana.total ? Math.round((m.total / semana.total) * 100) : 0 })),
};

return [{ json: { datos } }];
