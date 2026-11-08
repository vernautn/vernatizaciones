// Los productos que llegaron a su mínimo (stock ≤ mínimo), agrupados por
// proveedor, y el aviso para mandar. Si la planilla tiene «Vence», también lo
// que vence en los próximos días (o ya venció) y todavía tiene stock; si tiene
// «Contado», las diferencias con «Stock» (valorizadas con «Costo»). Si no hay
// nada de eso, no se manda nada.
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
  vence: ['vence', 'vencimiento', 'fecha de vencimiento', 'vto', 'vto.'],
  contado: ['contado', 'conteo', 'stock contado', 'conteo fisico'],
  costo: ['costo', 'costo unitario', 'precio de costo', 'precio de compra'],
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
const pesos = (n) => '$ ' + n.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

// Las fechas llegan como número de serie (días desde el 30/12/1899) o como texto (DD/MM/AAAA o AAAA-MM-DD).
function fechaDe(v) {
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000).toISOString().slice(0, 10);
  }
  const t = texto(v);
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
const diasHasta = (iso) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${hoy}T12:00:00Z`)) / 86400000);
const fechaTexto = (iso) => iso.split('-').reverse().join('/');
// Días de anticipación para los vencimientos (vacío: 15; 0: no avisar).
const diasVencimiento = texto(config.diasVencimiento) === '' ? 15 : Math.max(0, Math.round(Number(config.diasVencimiento) || 0));

let revisados = 0;
let sinMinimo = 0;
const reponer = [];
const vencimientos = [];
const diferencias = [];
for (const fila of filas.slice(1)) {
  const celda = (clave) => (columna[clave] === undefined ? '' : fila[columna[clave]]);
  const producto = texto(celda('producto'));
  if (!producto) continue;
  const stock = numero(celda('stock'));
  const minimo = numero(celda('minimo'));
  if (stock === null) continue;
  revisados++;
  const nombre = texto(celda('codigo')) ? `${producto} (${texto(celda('codigo'))})` : producto;
  const vence = fechaDe(celda('vence'));
  if (vence && stock > 0 && diasVencimiento > 0 && diasHasta(vence) <= diasVencimiento) {
    vencimientos.push({ producto: nombre, stock, vence, dias: diasHasta(vence) });
  }
  const contado = numero(celda('contado'));
  if (contado !== null && contado !== stock) {
    const costo = numero(celda('costo'));
    diferencias.push({ producto: nombre, stock, contado, valor: costo === null ? null : Math.round((contado - stock) * costo * 100) / 100 });
  }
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
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const soloReponer = !vencimientos.length && !diferencias.length;
const asunto = soloReponer
  ? reponer.length === 1
    ? `Stock bajo: ${reponer[0].producto}`
    : `Stock bajo: ${reponer.length} productos para reponer` + (sinStock > 0 ? ` (${sinStock} sin stock)` : '')
  : 'Stock: ' +
    [
      reponer.length ? `${reponer.length} para reponer` : '',
      vencimientos.length ? `${plural(vencimientos.length, 'vencimiento', 'vencimientos')}` : '',
      diferencias.length ? `${plural(diferencias.length, 'diferencia', 'diferencias')} de inventario` : '',
    ]
      .filter(Boolean)
      .join(', ');
vencimientos.sort((a, b) => a.vence.localeCompare(b.vence));
const lineaVence = (v) =>
  `• ${v.producto}: ${v.dias < 0 ? `venció el ${fechaTexto(v.vence)}` : v.dias === 0 ? 'vence hoy' : `vence el ${fechaTexto(v.vence)} (en ${plural(v.dias, 'día', 'días')})`} — quedan ${cantidad(v.stock)}`;
const totalDiferencias = diferencias.every((d) => d.valor !== null) ? diferencias.reduce((s, d) => s + d.valor, 0) : null;
const lineaDiferencia = (d) =>
  `• ${d.producto}: contaste ${cantidad(d.contado)}, la planilla dice ${cantidad(d.stock)} (${Math.abs(d.contado - d.stock) === 1 ? (d.contado < d.stock ? 'falta' : 'sobra') : d.contado < d.stock ? 'faltan' : 'sobran'} ${cantidad(Math.abs(d.contado - d.stock))}${d.valor !== null ? `, ${pesos(Math.abs(d.valor))}` : ''})`;
const cuerpo = [
  'Hola:',
  ...(reponer.length
    ? [
        '',
        reponer.length === 1 ? 'Este producto llegó a su stock mínimo:' : 'Estos productos llegaron a su stock mínimo:',
        ...ordenados.flatMap(([proveedor, productos]) => ['', proveedor, ...productos.map(linea)]),
      ]
    : []),
  ...(vencimientos.length ? ['', `Vencimientos (los próximos ${plural(diasVencimiento, 'día', 'días')} y lo vencido con stock):`, ...vencimientos.map(lineaVence)] : []),
  ...(diferencias.length
    ? [
        '',
        'Diferencias de inventario (lo contado contra lo anotado):',
        ...diferencias.map(lineaDiferencia),
        ...(totalDiferencias !== null && totalDiferencias !== 0 ? [`En total, ${totalDiferencias < 0 ? 'faltan' : 'sobran'} ${pesos(Math.abs(totalDiferencias))} en mercadería.`] : []),
        'Cuando corrijas el stock, borrá lo que anotaste en «Contado».',
      ]
    : []),
  '',
  `Revisamos la pestaña «${titulo}» de tu planilla de stock el ${hora.replace(', ', ' a las ')}. ` +
    'Mientras sigan así, te lo vamos a recordar cada día.',
  '',
  config.empresa ? `Aviso automático de ${config.empresa}.` : 'Aviso automático.',
].join('\n');

return [
  {
    json: {
      revisados,
      sinMinimo,
      cantidad: reponer.length,
      sinStock,
      proveedores: grupos.size,
      vencimientos: vencimientos.length,
      diferencias: diferencias.length,
      hayAlgo: reponer.length + vencimientos.length + diferencias.length > 0,
      asunto,
      texto: cuerpo,
    },
  },
];
