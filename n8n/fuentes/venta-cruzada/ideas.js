// @incluir planillas
// @incluir ventas
// Ideas de venta cruzada con las ventas del último año: qué productos suelen
// comprar juntos los mismos clientes («de los que compran A, el 60% también
// compra B») y, para cada cliente, qué le podrías ofrecer que todavía no
// compró. Una regla A → B cuenta si la cumplen 2 clientes o más y el 30% o
// más de los que compran A. Son ideas para vos: no se le escribe a nadie.
const config = $('Datos de la configuración').first().json;
const desde = sumarDias(hoyISO(), -365);
const ventas = leerVentas($input.first().json.values ?? [], { conProducto: true }).filter((v) => v.fecha >= desde);
const MAX_CLIENTES = 15;

const clientes = new Map();
const productos = new Map();
for (const v of ventas) {
  const c = clientes.get(v.id) ?? { nombre: v.cliente || v.mail, mail: v.mail, productos: new Set(), total: 0 };
  c.productos.add(v.claveProducto);
  c.total += v.monto;
  if (v.cliente) c.nombre = v.cliente;
  clientes.set(v.id, c);
  const p = productos.get(v.claveProducto) ?? { nombres: new Map(), compradores: new Set() };
  p.nombres.set(v.producto, (p.nombres.get(v.producto) ?? 0) + 1);
  p.compradores.add(v.id);
  productos.set(v.claveProducto, p);
}
// El nombre más usado de cada producto.
const nombre = (k) => [...productos.get(k).nombres].sort((a, b) => b[1] - a[1])[0][0];

// Reglas A → B.
const reglas = [];
for (const [a, pa] of productos) {
  if (pa.compradores.size < 2) continue;
  for (const [b, pb] of productos) {
    if (a === b) continue;
    let ambos = 0;
    for (const id of pa.compradores) if (pb.compradores.has(id)) ambos++;
    const confianza = ambos / pa.compradores.size;
    if (ambos >= 2 && confianza >= 0.3) reglas.push({ a, b, ambos, confianza });
  }
}

// Para cada cliente, lo mejor que le podrías ofrecer (hasta 2 productos).
const sugerencias = [];
for (const c of clientes.values()) {
  const opciones = new Map();
  for (const r of reglas) {
    if (!c.productos.has(r.a) || c.productos.has(r.b)) continue;
    const mejor = opciones.get(r.b);
    if (!mejor || r.confianza > mejor.confianza) opciones.set(r.b, r);
  }
  if (!opciones.size) continue;
  const top = [...opciones.values()].sort((x, y) => y.confianza - x.confianza).slice(0, 2);
  sugerencias.push({ c, top });
}
sugerencias.sort((x, y) => y.c.total - x.c.total);

const porcentaje = (n) => `${Math.round(n * 100)}%`;
const combos = reglas
  .filter((r) => r.a < r.b)
  .sort((x, y) => y.ambos - x.ambos || y.confianza - x.confianza)
  .slice(0, 5);

if (!sugerencias.length) {
  return [{
    json: {
      hayIdeas: false,
      resultado: 'ok',
      detalle: `Revisamos ${plural(ventas.length, 'venta', 'ventas')} del último año: todavía no hay productos que los mismos clientes compren juntos como para sugerir.`,
    },
  }];
}

const lineas = [
  'Hola:',
  '',
  `Con las ventas del último año de ${config.empresa}, estas son ideas para ofrecerle a cada cliente algo que todavía no te compró:`,
  '',
];
for (const { c, top } of sugerencias.slice(0, MAX_CLIENTES)) {
  const ideas = top
    .map((r) => `${nombre(r.b)} (de los que compran ${nombre(r.a)}, el ${porcentaje(r.confianza)} también lo compra)`)
    .join('; ');
  lineas.push(`• ${c.nombre}${c.mail ? ` (${c.mail})` : ''}: ${ideas}.`);
}
if (sugerencias.length > MAX_CLIENTES) lineas.push(`• … y ${plural(sugerencias.length - MAX_CLIENTES, 'cliente más', 'clientes más')}.`);
if (combos.length) {
  lineas.push('', 'Productos que más se compran juntos:');
  for (const r of combos) lineas.push(`• ${nombre(r.a)} y ${nombre(r.b)}: ${plural(r.ambos, 'cliente', 'clientes')}`);
}
lineas.push('', 'Son ideas sacadas de lo que ya compran tus clientes: elegí a quién y cómo ofrecérselo.');

return [{
  json: {
    hayIdeas: true,
    asunto: `Ideas de venta cruzada: ${plural(sugerencias.length, 'cliente', 'clientes')} para ofrecerle algo más`,
    texto: lineas.join('\n'),
    resultado: 'ok',
    detalle: `Te mandamos ideas de venta cruzada para ${plural(sugerencias.length, 'cliente', 'clientes')} (${plural(reglas.length, 'combinación', 'combinaciones')} de productos que se compran juntos).`,
  },
}];
