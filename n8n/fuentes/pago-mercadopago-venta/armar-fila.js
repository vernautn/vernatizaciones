// @incluir planillas
// @incluir tareas
// La fila para la planilla de ventas, siguiendo los títulos de sus columnas,
// el comprobante para el cliente y, si la empresa configuró la planilla de
// pendientes, la tarea de preparar lo que pagó. Si una planilla está vacía, el
// primer pago agrega también los títulos.
const MODELO = ['Fecha', 'Cliente', 'Detalle', 'Monto', 'Medio de pago', 'N° de operación'];
// Nombres de columna que se aceptan (sin mayúsculas ni tildes).
const ALIAS = {
  fecha: ['fecha', 'dia', 'fecha de pago', 'fecha de venta'],
  cliente: ['cliente', 'comprador', 'pagador', 'nombre'],
  detalle: ['detalle', 'descripcion', 'concepto', 'producto', 'productos'],
  monto: ['monto', 'importe', 'total', 'precio'],
  medio: ['medio de pago', 'medio', 'forma de pago'],
  operacion: ['n° de operacion', 'nº de operacion', 'numero de operacion', 'nro de operacion', 'operacion', 'id de pago'],
  neto: ['neto', 'neto recibido', 'monto neto', 'recibido'],
  mail: ['mail', 'email', 'e-mail', 'mail del cliente', 'correo'],
  referencia: ['referencia', 'pedido', 'n° de pedido', 'numero de pedido', 'orden'],
};
const MEDIOS = {
  account_money: 'dinero en cuenta',
  credit_card: 'tarjeta de crédito',
  debit_card: 'tarjeta de débito',
  prepaid_card: 'tarjeta prepaga',
  ticket: 'efectivo',
  atm: 'cajero',
  bank_transfer: 'transferencia',
  digital_currency: 'Mercado Crédito',
  digital_wallet: 'billetera digital',
};
const config = $('Datos de la configuración').first().json;
const { pago, hoja, encabezados } = $json;

// Fecha y hora de Argentina, como «2026-10-15 17:42» (Sheets la toma como fecha).
const partes = Object.fromEntries(
  new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .formatToParts(new Date(pago.aprobado))
    .map((p) => [p.type, p.value]),
);
const fecha = `${partes.year}-${partes.month}-${partes.day} ${partes.hour}:${partes.minute}`;

const medio =
  'Mercado Pago · ' +
  (MEDIOS[pago.tipo] ?? (pago.tipo || 'pago')) +
  (pago.tipo === 'credit_card' && pago.cuotas > 1 ? ` en ${pago.cuotas} cuotas` : '');
const columna = (titulo) => Object.keys(ALIAS).find((clave) => ALIAS[clave].includes(normalizar(titulo)));
const vacia = encabezados.length === 0;
// Si los títulos no se parecen a ninguno conocido, se carga en el orden de la planilla modelo.
const reconocidos = encabezados.filter((t) => columna(t)).length;
const titulos = vacia || reconocidos < 2 ? MODELO : encabezados;
const tiene = (clave) => titulos.some((t) => columna(t) === clave);

let detalle = pago.descripcion || pago.items.join(', ') || 'Cobro con Mercado Pago';
if (pago.referencia && !tiene('referencia')) detalle += ` · pedido ${pago.referencia}`;
const cliente = pago.cliente || 'Cliente de Mercado Pago';
const valores = {
  fecha,
  cliente,
  detalle,
  monto: pago.monto,
  medio,
  // Como texto: si no, Sheets lo mostraría como un número con puntos.
  operacion: `'${pago.id}`,
  neto: pago.neto ?? '',
  mail: pago.mail,
  referencia: pago.referencia,
};
// Se carga «como si lo escribiera el usuario» (para que la fecha y el monto
// sean fecha y número): un texto del pago que empiece con =, +, - o @ se
// tomaría como fórmula. El apóstrofo adelante lo deja como texto.
const comoTexto = (valor) => (typeof valor === 'string' && /^[=+\-@]/.test(valor) ? `'${valor}` : valor);
const fila = titulos.map((titulo) => comoTexto(valores[columna(titulo)] ?? ''));

// --- El comprobante: si hay texto y un mail de verdad (los de las cuentas de prueba no reciben) ---
const monto =
  (pago.moneda === 'ARS' ? '$ ' : `${pago.moneda} `) +
  pago.monto.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(pago.monto) ? 0 : 2, maximumFractionDigits: 2 });
const fechaPago = `${partes.day}/${partes.month}/${partes.year}`;
const deCuentaDePrueba = /@testuser\.com$/i.test(pago.mail);
const mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pago.mail) && !deCuentaDePrueba;
const plantilla = String(config.texto ?? '').trim();
const comprobante =
  plantilla && mailOk
    ? {
        para: pago.mail,
        asunto: `Recibimos tu pago${config.empresa ? ` — ${config.empresa}` : ''}`,
        texto: plantilla
          .replace(/\{cliente\}/g, pago.cliente || 'cliente')
          .replace(/\{monto\}/g, monto)
          .replace(/\{fecha\}/g, fechaPago)
          .replace(/\{operacion\}/g, pago.id)
          .replace(/\{empresa\}/g, config.empresa ?? ''),
      }
    : null;

// --- La tarea para la planilla de pendientes (si se pudo leer: ver «Un item por pago») ---
const tarea = $json.pendientes
  ? {
      hoja: $json.pendientes.hoja,
      cuerpo: {
        values: filasDeTareas(
          $json.pendientes.encabezados,
          [{ detalle: `Preparar o entregar lo que pagó ${cliente}: ${detalle} (${monto}, operación ${pago.id})`, vence: hoyISO() }],
          $itemIndex === 0,
        ),
      },
    }
  : null;

return {
  json: {
    pago,
    hoja,
    cliente,
    monto,
    medio,
    mandar: comprobante !== null,
    comprobante: comprobante ?? { para: '', asunto: '', texto: '' },
    sinComprobante: comprobante ? '' : !plantilla ? 'apagado' : deCuentaDePrueba ? 'cuenta de prueba' : 'sin mail',
    cuerpo: { values: vacia && $itemIndex === 0 ? [MODELO, fila] : [fila] },
    tarea,
    pendientesFallo: Boolean($json.pendientesFallo),
  },
};
