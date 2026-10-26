// --- Ayudas para leer planillas (n8n/fuentes/ayudas/planillas.js) ---
const ZONA = 'America/Argentina/Buenos_Aires';
const normalizar = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
const texto = (v) => String(v ?? '').trim();
const mailValido = (m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto(m));
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Un número de una celda: el número de Sheets, o un texto como «$ 12.300,50» o «1234.5». null si no hay. */
function numero(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let t = texto(v).replace(/[^\d.,-]/g, '');
  if (!t) return null;
  const coma = t.lastIndexOf(',');
  const punto = t.lastIndexOf('.');
  if (coma > punto) t = t.replace(/\./g, '').replace(',', '.');
  else if (coma >= 0) t = t.replace(/,/g, '');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** «$ 12.300» o «$ 12.300,50». */
const pesos = (n) =>
  '$ ' + n.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

/** AAAA-MM-DD de hoy en Argentina (o de dentro de n días). */
const hoyISO = (dias = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date(Date.now() + dias * 86400000));
const sumarDias = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const diasEntre = (desde, hasta) => Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 86400000);
const fechaTexto = (iso) => iso.split('-').reverse().join('/');

/**
 * La fecha de una celda como AAAA-MM-DD: el número de serie de Sheets (días
 * desde el 30/12/1899, con la hora como fracción) o un texto (AAAA-MM-DD, con
 * o sin hora, o DD/MM/AAAA). '' si no se entiende.
 */
function fechaISO(v) {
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

/** Las columnas de una planilla según sus títulos (sin mayúsculas ni tildes): { clave: índice }. */
function columnas(encabezados, alias) {
  const titulos = (encabezados ?? []).map(normalizar);
  const indices = {};
  for (const [clave, nombres] of Object.entries(alias)) {
    const i = titulos.findIndex((t) => nombres.includes(t));
    if (i >= 0) indices[clave] = i;
  }
  return indices;
}

/** La pestaña a usar: la del link (#gid=…), la primera cuyo nombre coincide con un patrón (en orden) o la primera. */
function elegirHoja(hojas, gid, patrones) {
  const porGid = gid ? hojas.find((h) => String(h.sheetId) === String(gid)) : null;
  if (porGid) return porGid;
  for (const patron of patrones) {
    const hoja = hojas.find((h) => patron.test(normalizar(h.title)));
    if (hoja) return hoja;
  }
  return hojas[0] ?? null;
}

/** El nombre de una pestaña para la notación A1 (entre comillas simples, y las de adentro duplicadas). */
const rangoHoja = (titulo) => `'${String(titulo).replace(/'/g, "''")}'`;

/** Una clave para /api/n8n/nuevos y el Historial: solo letras, números, - y _. */
const clave = (...partes) =>
  partes
    .map((p) => normalizar(p).replace(/[^a-z0-9]+/g, '_'))
    .join('-')
    .slice(0, 100);
// --- Fin de las ayudas ---
