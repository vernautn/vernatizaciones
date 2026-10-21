// Qué hay que recordar hoy. Por cada factura sin pagar:
// - si vence dentro de los próximos «días antes»: recordatorio al cliente;
// - si venció hace «días después» o más: recordatorio de vencida al cliente y
//   aviso a la empresa.
// Cada uno se manda una sola vez: queda anotado en «Último recordatorio».
const ZONA = 'America/Argentina/Buenos_Aires';
const config = $('Datos de la configuración').first().json;
const { hoja } = $('Elegir la pestaña').first().json;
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
  numero: ['numero', 'nro', 'n°', 'factura', 'comprobante', 'numero de factura'],
  cliente: ['cliente', 'razon social', 'nombre'],
  mail: ['mail del cliente', 'mail', 'email', 'e-mail', 'correo', 'mail cliente'],
  monto: ['monto', 'importe', 'total', 'saldo'],
  vencimiento: ['vencimiento', 'vence', 'fecha de vencimiento'],
  estado: ['estado', 'pagada', 'cobrada'],
  ultimo: ['ultimo recordatorio', 'recordatorio', 'ultimo aviso'],
};
const encabezados = (filas[0] ?? []).map(normalizar);
const columna = {};
for (const [clave, alias] of Object.entries(ALIAS)) {
  const i = encabezados.findIndex((titulo) => alias.includes(titulo));
  if (i >= 0) columna[clave] = i;
}
if (columna.vencimiento === undefined) {
  fallar('En tu planilla de facturas pendientes falta la columna «Vencimiento». Fijate en la planilla modelo qué columnas lleva.');
}
// Si no tiene la columna «Último recordatorio», se agrega después de la última.
const nuevaColumna = columna.ultimo === undefined;
const indiceUltimo = nuevaColumna ? encabezados.length : columna.ultimo;
const letra = (indice) => {
  let resultado = '';
  for (let n = indice + 1; n > 0; n = Math.floor((n - 1) / 26)) resultado = String.fromCharCode(65 + ((n - 1) % 26)) + resultado;
  return resultado;
};

// --- Fechas: de Sheets llegan como número de serie (días desde el 30/12/1899) o como texto ---
const aISO = (fecha) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(fecha);
const hoy = aISO(new Date());
function fechaISO(valor) {
  if (typeof valor === 'number' && valor > 20000 && valor < 80000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(valor) * 86400000).toISOString().slice(0, 10);
  }
  const t = texto(valor);
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
const diasEntre = (desde, hasta) => Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 86400000);
const fechaTexto = (iso) => iso.split('-').reverse().join('/');
const montoTexto = (valor) =>
  typeof valor === 'number'
    ? '$ ' + valor.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(valor) ? 0 : 2, maximumFractionDigits: 2 })
    : texto(valor);

const PAGADA = new Set(['pagada', 'pagado', 'paga', 'pago', 'cobrada', 'cobrado', 'saldada', 'saldado', 'cancelada', 'cancelado', 'anulada', 'anulado', 'si', 'ok']);
const diasAntes = Number(config.diasAntes) || 0;
const diasDespues = Math.max(1, Number(config.diasDespues) || 1);
const completar = (plantilla, datos) =>
  String(plantilla ?? '')
    .replace(/\{cliente\}/g, datos.cliente)
    .replace(/\{numero\}/g, datos.numero)
    .replace(/\{monto\}/g, datos.monto)
    .replace(/\{vencimiento\}/g, datos.vencimiento);

let revisadas = 0;
let sinMail = 0;
const recordatorios = [];
const impagas = [];
const anotar = [];

filas.slice(1).forEach((fila, i) => {
  const celda = (clave) => (columna[clave] === undefined ? '' : fila[columna[clave]]);
  if (!fila.some((valor) => texto(valor) !== '')) return;
  if (PAGADA.has(normalizar(celda('estado')))) return;
  const vencimiento = fechaISO(celda('vencimiento'));
  if (!vencimiento) return;
  revisadas++;

  // Cualquier anotación cuenta como recordatorio previo; «vencida», como el segundo.
  const ultimo = normalizar(fila[indiceUltimo]);
  const faltan = diasEntre(hoy, vencimiento);
  let tipo = null;
  if (!/vencid/.test(ultimo) && faltan <= -diasDespues) tipo = 'vencida';
  else if (!ultimo && faltan >= 0 && faltan <= diasAntes) tipo = 'antes';
  if (!tipo) return;

  const datos = {
    cliente: texto(celda('cliente')) || 'cliente',
    numero: texto(celda('numero')),
    monto: montoTexto(celda('monto')),
    vencimiento: fechaTexto(vencimiento),
  };
  const mail = texto(celda('mail'));
  const conMail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail);
  const marca = `${hoy} · ${tipo === 'antes' ? 'antes del vencimiento' : 'vencida'}`;
  const celdaUltimo = `${hoja}!${letra(indiceUltimo)}${i + 2}`;
  const factura = datos.numero ? `la factura ${datos.numero}` : 'tu factura';

  if (tipo === 'vencida') impagas.push({ ...datos, diasVencida: -faltan, conMail });
  if (conMail) {
    recordatorios.push({
      tipo,
      para: mail,
      asunto: tipo === 'antes' ? `Recordatorio: ${factura} vence el ${datos.vencimiento}` : `Aviso: ${factura} está vencida`,
      texto: completar(tipo === 'antes' ? config.texto : config.textoVencida, datos),
      celda: celdaUltimo,
      marca,
      ...datos,
    });
  } else {
    sinMail++;
    // Sin mail no se le puede escribir al cliente; la vencida se avisa a la empresa una sola vez.
    if (tipo === 'vencida') anotar.push({ range: celdaUltimo, values: [[`${marca} (sin mail del cliente)`]] });
  }
});

return [
  {
    json: {
      revisadas,
      sinMail,
      recordatorios,
      impagas,
      anotar,
      encabezadoUltimo: nuevaColumna ? { range: `${hoja}!${letra(indiceUltimo)}1`, values: [['Último recordatorio']] } : null,
    },
  },
];
