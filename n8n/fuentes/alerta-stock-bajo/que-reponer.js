// Los productos que llegaron a su mínimo (stock ≤ mínimo), agrupados por
// proveedor, y el aviso para mandar. Si no hay ninguno, no se manda nada.
const ZONA = 'America/Argentina/Buenos_Aires';
const config = $('Datos de la configuración').first().json;
const { titulo } = $('Elegir la pestaña').first().json;
const filas = $input.first().json.values ?? [];

const normalizar = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
const texto = (valor) => String(valor ?? '').trim();
const fallar = (mensaje) => {
  throw new Error('vz: ' + mensaje);
};

// --- Columnas, por el título (sin mayúsculas ni tildes) ---
const ALIAS = {
  producto: ['producto', 'articulo', 'descripcion', 'nombre', 'item'],
  stock: ['stock', 'stock actual', 'cantidad', 'existencia', 'disponible', 'unidades'],
  minimo: ['minimo', 'stock minimo', 'punto de pedido', 'reponer con', 'alerta'],
  proveedor: ['proveedor', 'proveedores', 'distribuidor'],
  codigo: ['codigo', 'cod', 'sku'],
};
const encabezados = (filas[0] ?? []).map(normalizar);
const columna = {};
for (const [clave, alias] of Object.entries(ALIAS)) {
  const i = encabezados.findIndex((t) => alias.includes(t));
  if (i >= 0) columna[clave] = i;
}
const faltan = ['producto', 'stock', 'minimo'].filter((c) => columna[c] === undefined);
if (faltan.length > 0) {
  const nombres = { producto: '«Producto»', stock: '«Stock»', minimo: '«Mínimo»' };
  fallar(
    `En tu planilla de stock ${faltan.length === 1 ? 'falta la columna' : 'faltan las columnas'} ` +
      `${faltan.map((c) => nombres[c]).join(' y ')}. Fijate en la planilla modelo qué columnas lleva.`,
  );
}

// Los números llegan como número (UNFORMATTED_VALUE); si alguien los escribió
// como texto, se aceptan «1.234,5» y «1234.5».
function numero(valor) {
  if (typeof valor === 'number') return valor;
  let t = texto(valor).replace(/[^\d,.-]/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
const cantidad = (n) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });

let revisados = 0;
let sinMinimo = 0;
const reponer = [];
for (const fila of filas.slice(1)) {
  const celda = (clave) => (columna[clave] === undefined ? '' : fila[columna[clave]]);
  const producto = texto(celda('producto'));
  if (!producto) continue;
  const stock = numero(celda('stock'));
  const minimo = numero(celda('minimo'));
  if (stock === null) continue;
  revisados++;
  if (minimo === null) {
    sinMinimo++;
    continue;
  }
  if (stock <= minimo) {
    const codigo = texto(celda('codigo'));
    reponer.push({ producto: codigo ? `${producto} (${codigo})` : producto, stock, minimo, proveedor: texto(celda('proveedor')) });
  }
}

// --- El aviso: por proveedor (los sin proveedor, al final) ---
const SIN_PROVEEDOR = 'Sin proveedor en la planilla';
const grupos = new Map();
for (const p of reponer) {
  const clave = p.proveedor || SIN_PROVEEDOR;
  if (!grupos.has(clave)) grupos.set(clave, []);
  grupos.get(clave).push(p);
}
const ordenados = [...grupos.entries()].sort(([a], [b]) =>
  a === SIN_PROVEEDOR ? 1 : b === SIN_PROVEEDOR ? -1 : a.localeCompare(b, 'es'),
);
const linea = (p) =>
  `• ${p.producto}: ${p.stock <= 0 ? 'sin stock' : `quedan ${cantidad(p.stock)}`} (mínimo ${cantidad(p.minimo)})`;
const hora = new Intl.DateTimeFormat('es-AR', {
  timeZone: ZONA,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
}).format(new Date());

const sinStock = reponer.filter((p) => p.stock <= 0).length;
const asunto =
  reponer.length === 1
    ? `Stock bajo: ${reponer[0].producto}`
    : `Stock bajo: ${reponer.length} productos para reponer` + (sinStock > 0 ? ` (${sinStock} sin stock)` : '');
const cuerpo = [
  'Hola:',
  '',
  reponer.length === 1 ? 'Este producto llegó a su stock mínimo:' : 'Estos productos llegaron a su stock mínimo:',
  ...ordenados.flatMap(([proveedor, productos]) => ['', proveedor, ...productos.map(linea)]),
  '',
  `Revisamos la pestaña «${titulo}» de tu planilla de stock el ${hora.replace(', ', ' a las ')}. ` +
    'Mientras sigan en el mínimo, te lo vamos a recordar cada día.',
  '',
  config.empresa ? `Aviso automático de ${config.empresa}.` : 'Aviso automático.',
].join('\n');

return [{ json: { revisados, sinMinimo, cantidad: reponer.length, sinStock, proveedores: grupos.size, asunto, texto: cuerpo } }];
