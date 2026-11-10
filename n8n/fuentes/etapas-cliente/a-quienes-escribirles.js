// @incluir planillas
// @incluir ventas
// Los clientes que acaban de pasar a otra etapa, según tu planilla de ventas
// (las compras de días distintos de cada mail):
// - Primera compra: compró una sola vez, hace «días después» (hasta una
//   semana más, por si un día no corrió).
// - Cliente frecuente: la compra que lo hizo llegar a «compras para ser
//   frecuente» fue en la última semana.
// - Cliente VIP: lo que lleva comprado pasó el monto que elegiste con una
//   compra de la última semana.
// Cada etapa le llega una sola vez a cada cliente (la clave es la etapa y su
// mail) y, si le tocan dos el mismo día, solo la más alta (la otra sale al día
// siguiente). Una etapa sin texto no se manda.
const config = $('Datos de la configuración').first().json;
const filas = $('Leer las ventas').first().json.values ?? [];
const ventas = leerVentas(filas);
if (filas.length > 1 && columnas(filas[0], ALIAS_VENTAS).mail === undefined) {
  throw new Error('vz: Para escribirles a tus clientes, tu planilla de ventas necesita una columna «Mail».');
}
const VENTANA = 7;
const hoy = hoyISO();
const entero = (v, defecto, min, max) => Math.min(max, Math.max(min, Math.round(Number(v) || defecto)));
const diasBienvenida = entero(config.diasBienvenida, 2, 1, 30);
const comprasFrecuente = entero(config.comprasFrecuente, 3, 2, 50);
const montoVip = Math.max(0, Number(config.montoVip) || 0);

const porCliente = new Map();
for (const v of ventas) {
  if (!v.mail) continue;
  const c = porCliente.get(v.mail) ?? { mail: v.mail, nombre: '', dias: new Map(), total: 0 };
  if (v.cliente && !ANONIMO_VENTAS.test(normalizar(v.cliente))) c.nombre = v.cliente;
  c.dias.set(v.fecha, (c.dias.get(v.fecha) ?? 0) + v.monto);
  c.total += v.monto;
  porCliente.set(v.mail, c);
}

const ETAPAS = {
  vip: { nombre: 'cliente VIP', asunto: config.asuntoVip, texto: config.textoVip },
  frecuente: { nombre: 'cliente frecuente', asunto: config.asuntoFrecuente, texto: config.textoFrecuente },
  primera: { nombre: 'primera compra', asunto: config.asuntoPrimera, texto: config.textoPrimera },
};
const activa = (e) => texto(ETAPAS[e].texto) !== '';

const candidatos = [];
const resumen = { primera: 0, frecuente: 0, vip: 0 };
for (const c of porCliente.values()) {
  const fechas = [...c.dias.keys()].sort();
  const compras = fechas.length;
  const etapas = [];
  if (activa('vip') && montoVip > 0 && c.total >= montoVip) {
    // La compra con la que el acumulado pasó el monto.
    let acumulado = 0;
    const cruce = fechas.find((f) => (acumulado += c.dias.get(f)) >= montoVip);
    if (cruce && diasEntre(cruce, hoy) < VENTANA) etapas.push('vip');
  }
  if (activa('frecuente') && compras >= comprasFrecuente && diasEntre(fechas[comprasFrecuente - 1], hoy) < VENTANA) etapas.push('frecuente');
  if (activa('primera') && compras === 1) {
    const desde = diasEntre(fechas[0], hoy);
    if (desde >= diasBienvenida && desde < diasBienvenida + VENTANA) etapas.push('primera');
  }
  if (!etapas.length) continue;
  const e = etapas[0];
  resumen[e]++;
  const valores = {
    cliente: c.nombre.split(/\s+/)[0] || '',
    compras: String(compras),
    total: pesos(Math.round(c.total)),
    empresa: config.empresa ?? '',
  };
  const completar = (t) =>
    String(t ?? '')
      .replace(/\{(\w+)\}/g, (m, k) => (k in valores ? valores[k] : m))
      .replace(/Hola\s+([:,])/g, 'Hola$1');
  candidatos.push({
    clave: clave('etapa', e, c.mail),
    etapa: ETAPAS[e].nombre,
    para: c.mail,
    nombre: c.nombre || c.mail,
    asunto: completar(ETAPAS[e].asunto || '¡Gracias, {cliente}!'),
    texto: completar(ETAPAS[e].texto),
  });
}

return [{ json: { clientes: porCliente.size, candidatos, ids: candidatos.map((c) => c.clave).join(',') } }];
