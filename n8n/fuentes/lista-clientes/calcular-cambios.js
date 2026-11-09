// @incluir planillas
// @incluir grilla
// Junta a los clientes de todas las fuentes en una sola lista, sin repetir:
// una persona es la misma si coincide el mail, el teléfono (sus últimos 10
// números) o la cuenta de Instagram. Lo compara con lo que ya tiene la
// planilla y devuelve qué celdas cambiar y qué filas agregar:
// - Nombre, Mail, Teléfono e Instagram solo se completan si están vacíos: si
//   la empresa corrigió algo, se respeta.
// - Origen, Primer contacto, Último contacto, Compras, Total comprado y Última
//   compra se calculan solos (Origen suma lo que ya decía).
// - «Tipo»: «Cliente» si ya compró, «Prospecto» si todavía no (solo si la
//   columna está vacía o dice una de esas dos: si escribiste otra cosa, como
//   «Mayorista», se respeta).
// - Si dos filas de la lista ya eran la misma persona (mismo mail, teléfono o
//   Instagram), se avisa en el Historial y, si la planilla tiene la columna
//   «Posible duplicado», se anota ahí con qué fila. No se borra ni se junta
//   nada solo.
// - «Segmento» (si la columna existe): Nuevo, Frecuente, VIP, En riesgo,
//   Inactivo, Ocasional o Prospecto, según las compras (ver segmentoDe). Como
//   «Tipo», solo si está vacía o dice uno de esos: si escribiste otra cosa, se respeta.
// - «Campaña»: de qué anuncio o sitio llegó por el formulario (la primera vez);
//   solo se completa si está vacía.
// - Las demás columnas (por ejemplo «Notas») no se tocan nunca.
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const leidas = $('Leer las planillas').all().map((i) => i.json);
const leida = (papel) => {
  const i = pedidos.findIndex((p) => p.papel === papel);
  return i >= 0 ? leidas[i] : null;
};
const mensajes = $('Contactos de los mensajes').isExecuted ? ($('Contactos de los mensajes').first().json.contactos ?? []) : [];

const MODELO = ['Nombre', 'Mail', 'Teléfono', 'Instagram', 'Tipo', 'Segmento', 'Origen', 'Campaña', 'Primer contacto', 'Último contacto', 'Compras', 'Total comprado', 'Última compra'];
const ALIAS = {
  nombre: ['nombre', 'nombre y apellido', 'cliente', 'contacto', 'razon social'],
  mail: ['mail', 'email', 'e-mail', 'correo'],
  telefono: ['telefono', 'tel', 'celular', 'whatsapp'],
  instagram: ['instagram'],
  origen: ['origen', 'fuente', 'de donde vino'],
  primero: ['primer contacto', 'cliente desde', 'alta'],
  ultimo: ['ultimo contacto'],
  compras: ['compras', 'cantidad de compras'],
  total: ['total comprado', 'total'],
  ultimaCompra: ['ultima compra'],
  tipo: ['tipo', 'tipo de cliente', 'etapa'],
  duplicado: ['posible duplicado', 'duplicado', 'repetido'],
  segmento: ['segmento', 'segmento del cliente'],
  campania: ['campana', 'origen de la campana', 'utm', 'anuncio'],
};
const IDENTIDAD = ['nombre', 'mail', 'telefono', 'instagram'];
const ANONIMO = /^(|consumidor final|cliente de mercado pago|cliente|varios|mostrador)$/;

const mailDe = (v) => (mailValido(v) ? texto(v).toLowerCase() : '');
const clavesDe = (c) => {
  const digitos = texto(c.telefono).replace(/\D/g, '');
  return [
    c.mail ? `mail:${c.mail.toLowerCase()}` : '',
    digitos.length >= 8 ? `tel:${digitos.slice(-10)}` : '',
    c.instagram ? `ig:${texto(c.instagram).replace(/^@/, '').toLowerCase()}` : '',
  ].filter(Boolean);
};
const diaEnArgentina = (iso) => (iso ? new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date(iso)) : '');

// --- Lo que ya tiene la lista ---
const hojaLista = hojaDeGrilla(leida('lista'), config.gidLista, [/cliente/, /lista/]);
if (!hojaLista) throw new Error('vz: La planilla de la lista de clientes no tiene ninguna pestaña.');
const filasLista = filasDeGrilla(hojaLista);
const encabezados = filasLista[0] ?? [];
const vacia = encabezados.every((t) => texto(t) === '');
const titulos = vacia ? MODELO : encabezados;
const col = columnas(titulos, ALIAS);
if (!['mail', 'telefono', 'instagram'].some((c) => col[c] !== undefined)) {
  throw new Error(
    'vz: La planilla de la lista de clientes tiene que estar vacía o tener las columnas de la planilla modelo (por lo menos «Mail» o «Teléfono»).',
  );
}

const clientes = [];
const indice = new Map();
const nuevoCliente = (fila, actual = []) => ({
  fila,
  actual,
  tocado: false,
  nombre: '',
  mail: '',
  telefono: '',
  instagram: '',
  origenes: new Set(),
  primero: '',
  ultimo: '',
  compras: 0,
  total: 0,
  ultimaCompra: '',
  campania: '',
  campaniaFecha: '',
});
const registrar = (c) => clavesDe(c).forEach((k) => indice.has(k) || indice.set(k, c));
const MOTIVO = { mail: 'mismo mail', tel: 'mismo teléfono', ig: 'mismo Instagram' };

// Filas de la lista que ya eran la misma persona: { fila, otra, motivo }.
const duplicados = [];
filasLista.slice(1).forEach((fila, i) => {
  // La fila 1 son los títulos: la primera de datos es la 2.
  const c = nuevoCliente(i + 2, fila);
  for (const k of IDENTIDAD) c[k] = col[k] === undefined ? '' : texto(fila[col[k]]);
  c.mail = mailDe(c.mail) || c.mail;
  if (clavesDe(c).length === 0) return;
  const repetida = clavesDe(c).find((k) => indice.has(k));
  if (repetida) duplicados.push({ fila: c.fila, otra: indice.get(repetida).fila, motivo: MOTIVO[repetida.split(':')[0]] });
  clientes.push(c);
  registrar(c);
});

// --- Las fuentes ---
function sumar(r) {
  const claves = clavesDe(r);
  if (claves.length === 0) return;
  let c = claves.map((k) => indice.get(k)).find(Boolean);
  if (!c) {
    c = nuevoCliente(null);
    clientes.push(c);
  }
  c.tocado = true;
  const nombre = texto(r.nombre);
  // En una fila que ya existe, el nombre solo se completa si está vacío. En una
  // nueva, gana el del formulario o el de las ventas (el de WhatsApp suele ser
  // un apodo) y, entre esos, el más reciente.
  const prioridad = r.origen === 'WhatsApp' || r.origen === 'Instagram' ? 1 : 2;
  const mejor = prioridad > (c.prioridadNombre ?? 0) || (prioridad === c.prioridadNombre && r.ultimo >= c.ultimo);
  if (nombre && !ANONIMO.test(normalizar(nombre)) && (!c.nombre || (c.fila === null && mejor))) {
    c.nombre = nombre;
    c.prioridadNombre = prioridad;
  }
  for (const k of ['mail', 'telefono', 'instagram']) if (!c[k] && r[k]) c[k] = r[k];
  // La campaña de la primera vez que llegó por el formulario.
  if (r.campania && (!c.campania || (r.primero && r.primero < c.campaniaFecha))) {
    c.campania = r.campania;
    c.campaniaFecha = r.primero ?? '';
  }
  c.origenes.add(r.origen);
  if (r.primero && (!c.primero || r.primero < c.primero)) c.primero = r.primero;
  if (r.ultimo && (!c.ultimo || r.ultimo > c.ultimo)) c.ultimo = r.ultimo;
  if (r.compra) {
    c.compras++;
    c.total += r.compra.monto;
    if (r.compra.fecha > c.ultimaCompra) c.ultimaCompra = r.compra.fecha;
  }
  registrar(c);
}

const FECHA = ['fecha', 'fecha y hora', 'dia', 'cuando', 'fecha de venta', 'fecha de pago'];
function leerFuente(papel, gid, patrones, alias) {
  const planilla = leida(papel);
  const hoja = planilla ? hojaDeGrilla(planilla, gid, patrones) : null;
  if (!hoja) return [];
  const filas = filasDeGrilla(hoja);
  const cols = columnas(filas[0], alias);
  return filas.slice(1).map((fila) => Object.fromEntries(Object.entries(cols).map(([k, i]) => [k, fila[i] ?? ''])));
}

for (const f of leerFuente('contactos', config.gidContactos, [/cliente/, /contacto/, /consulta/], {
  fecha: FECHA,
  nombre: ALIAS.nombre,
  mail: ALIAS.mail,
  telefono: ALIAS.telefono,
  campania: ALIAS.campania,
})) {
  const fecha = fechaISO(f.fecha);
  sumar({
    nombre: f.nombre,
    mail: mailDe(f.mail),
    telefono: texto(f.telefono),
    origen: 'Formulario',
    primero: fecha,
    ultimo: fecha,
    campania: texto(f.campania).slice(0, 200),
  });
}

const conVentas = Boolean(leida('ventas'));
for (const f of leerFuente('ventas', config.gidVentas, [/venta/], {
  fecha: FECHA,
  nombre: ['cliente', 'nombre', 'comprador', 'pagador'],
  mail: [...ALIAS.mail, 'mail del cliente'],
  telefono: ALIAS.telefono,
  monto: ['monto', 'importe', 'total', 'precio'],
})) {
  const fecha = fechaISO(f.fecha);
  sumar({
    nombre: f.nombre,
    mail: mailDe(f.mail),
    telefono: texto(f.telefono),
    origen: 'Compra',
    primero: fecha,
    ultimo: fecha,
    compra: fecha ? { fecha, monto: numero(f.monto) ?? 0 } : null,
  });
}

for (const m of mensajes) {
  const whatsapp = m.canal === 'whatsapp';
  sumar({
    nombre: m.nombre,
    telefono: whatsapp ? `+${texto(m.contacto).replace(/^\+/, '')}` : '',
    instagram: whatsapp ? '' : texto(m.contacto),
    origen: whatsapp ? 'WhatsApp' : 'Instagram',
    primero: diaEnArgentina(m.primero),
    ultimo: diaEnArgentina(m.ultimo),
  });
}

// --- Segmentos (#66) ---
// VIP: el 10% que más compró (con 2 o más compras), si hay por lo menos 10 clientes con compras.
const hoy = hoyISO();
const totales = clientes.filter((c) => c.compras > 0).map((c) => c.total).sort((a, b) => b - a);
const pisoVIP = totales.length >= 10 ? totales[Math.max(0, Math.ceil(totales.length * 0.1) - 1)] : Infinity;
function segmentoDe(c) {
  if (!c.compras || !c.ultimaCompra) return 'Prospecto';
  const dias = diasEntre(c.ultimaCompra, hoy);
  if (dias > 180) return 'Inactivo';
  if (c.compras >= 2 && c.total >= pisoVIP) return 'VIP';
  if (c.compras >= 3 && dias <= 90) return 'Frecuente';
  if (c.compras >= 2 && dias > 90) return 'En riesgo';
  if (c.compras === 1 && dias <= 60) return 'Nuevo';
  return 'Ocasional';
}
// Los valores de «Segmento» que pone la automatización (los demás son de la empresa y no se tocan).
const SEGMENTOS = new Set(['', 'nuevo', 'frecuente', 'vip', 'en riesgo', 'inactivo', 'ocasional', 'prospecto']);

// --- Qué cambiar ---
const hoja = rangoHoja(hojaLista.properties?.title ?? 'Hoja 1');
const letra = (i) => {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};
// Se carga «como si lo escribiera el usuario» (las fechas quedan fechas): un
// texto que empiece con =, +, - o @ se tomaría como fórmula, y el teléfono o
// el id de Instagram, como número. El apóstrofo adelante los deja como texto.
const comoTexto = (v) => (typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : v);
const valorDe = (c, k) => {
  if (k === 'telefono' || k === 'instagram') return c[k] ? `'${c[k]}` : '';
  if (k === 'origen') return [...c.origenes].sort().join(', ');
  if (k === 'compras') return conVentas ? c.compras : '';
  if (k === 'total') return conVentas ? Math.round(c.total * 100) / 100 : '';
  if (k === 'tipo') return conVentas ? (c.compras > 0 ? 'Cliente' : 'Prospecto') : '';
  if (k === 'duplicado') return '';
  if (k === 'segmento') return conVentas ? segmentoDe(c) : '';
  return comoTexto(c[k]);
};
// Los valores de «Tipo» que pone la automatización (los demás son de la empresa y no se tocan).
const TIPOS = new Set(['', 'cliente', 'prospecto']);

const actualizar = [];
let actualizados = 0;
for (const c of clientes.filter((x) => x.fila !== null && x.tocado)) {
  const actual = (k) => c.actual[col[k]] ?? '';
  const cambios = [];
  for (const k of [...IDENTIDAD, 'campania']) {
    if (col[k] !== undefined && texto(actual(k)) === '' && c[k]) cambios.push([k, valorDe(c, k)]);
  }
  if (col.origen !== undefined) {
    const antes = texto(actual('origen'));
    const todos = [...new Set([...antes.split(/\s*,\s*/).filter(Boolean), ...c.origenes])].sort().join(', ');
    if (todos !== antes) cambios.push(['origen', comoTexto(todos)]);
  }
  for (const [k, gana] of [
    ['primero', (antes, nuevo) => (antes && antes < nuevo ? antes : nuevo)],
    ['ultimo', (antes, nuevo) => (antes && antes > nuevo ? antes : nuevo)],
  ]) {
    if (col[k] === undefined || !c[k]) continue;
    const antes = fechaISO(actual(k));
    const nuevo = gana(antes, c[k]);
    if (nuevo !== antes) cambios.push([k, nuevo]);
  }
  if (conVentas) {
    if (col.compras !== undefined && numero(actual('compras')) !== c.compras) cambios.push(['compras', c.compras]);
    const total = Math.round(c.total * 100) / 100;
    if (col.total !== undefined && numero(actual('total')) !== total) cambios.push(['total', total]);
    if (col.ultimaCompra !== undefined && fechaISO(actual('ultimaCompra')) !== c.ultimaCompra) cambios.push(['ultimaCompra', c.ultimaCompra]);
    if (col.tipo !== undefined && TIPOS.has(normalizar(actual('tipo')))) {
      const tipo = valorDe(c, 'tipo');
      if (texto(actual('tipo')) !== tipo) cambios.push(['tipo', tipo]);
    }
    if (col.segmento !== undefined && SEGMENTOS.has(normalizar(actual('segmento')))) {
      const segmento = valorDe(c, 'segmento');
      if (texto(actual('segmento')) !== segmento) cambios.push(['segmento', segmento]);
    }
  }
  if (cambios.length === 0) continue;
  actualizados++;
  for (const [k, v] of cambios) actualizar.push({ range: `${hoja}!${letra(col[k])}${c.fila}`, values: [[v]] });
}

// Los repetidos que ya estaban: se anotan en «Posible duplicado» (si la columna existe y no lo dice ya).
let duplicadosAnotados = 0;
if (col.duplicado !== undefined) {
  for (const d of duplicados) {
    const fila = filasLista[d.fila - 1] ?? [];
    const valor = `Fila ${d.otra} (${d.motivo})`;
    if (texto(fila[col.duplicado]) === valor) continue;
    actualizar.push({ range: `${hoja}!${letra(col.duplicado)}${d.fila}`, values: [[valor]] });
    duplicadosAnotados++;
  }
}

// Un cliente nuevo se agrega solo si la planilla tiene dónde anotar algo que lo
// identifique (por ejemplo, uno de Instagram necesita la columna «Instagram»):
// si no, en la vuelta siguiente no se lo reconocería y se agregaría de nuevo.
const identificable = (c) => ['mail', 'telefono', 'instagram'].some((k) => c[k] && col[k] !== undefined);
const nuevos = clientes.filter((c) => c.fila === null && identificable(c)).slice(0, 1000);
const filasNuevas = nuevos.map((c) => {
  const fila = titulos.map(() => '');
  for (const [k, i] of Object.entries(col)) fila[i] = valorDe(c, k);
  return fila;
});
const agregar = vacia && filasNuevas.length > 0 ? [MODELO, ...filasNuevas] : filasNuevas;

return [
  {
    json: {
      hoja,
      actualizar: actualizar.slice(0, 5000),
      agregar,
      nuevos: nuevos.length,
      actualizados,
      duplicados: duplicados.slice(0, 50),
      duplicadosAnotados,
      total: clientes.filter((c) => c.fila !== null).length + nuevos.length,
    },
  },
];
