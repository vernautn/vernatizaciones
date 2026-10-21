// Calcula los números del día a partir de las planillas leídas.
// Los errores que empiezan con "vz: " se muestran tal cual en el Historial.
const ZONA = 'America/Argentina/Buenos_Aires';
const aISO = (fecha) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(fecha);
const sumarDias = (iso, dias) => {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};
const ahora = new Date();
const hoy = aISO(ahora);
const ayer = sumarDias(hoy, -1);
const maniana = sumarDias(hoy, 1);

const normalizar = (texto) =>
  String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const titulo = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
const fallar = (mensaje) => {
  throw new Error('vz: ' + mensaje);
};

// Nombres de columna que se aceptan (sin mayúsculas ni tildes).
const ALIAS = {
  fecha: ['fecha', 'dia'],
  monto: ['monto', 'importe', 'total'],
  cliente: ['cliente', 'nombre'],
  detalle: ['detalle', 'descripcion', 'concepto', 'producto'],
  medio: ['medio de pago', 'forma de pago', 'medio'],
  vence: ['vence', 'vencimiento'],
  estado: ['estado'],
};
const VACIA = { texto: '', numero: undefined };

const filasCrudas = (hoja) =>
  (hoja.data?.[0]?.rowData ?? [])
    .map((fila) =>
      (fila.values ?? []).map((v) => ({
        texto: String(v.formattedValue ?? '').trim(),
        numero: v.effectiveValue?.numberValue,
      })),
    )
    .filter((fila) => fila.some((celda) => celda.texto !== ''));

// Si las pestañas no tienen nombre, se reconocen por sus columnas.
function papelPorColumnas(hoja) {
  const encabezados = (filasCrudas(hoja)[0] ?? []).map((celda) => normalizar(celda.texto));
  const tiene = (clave) => ALIAS[clave].some((alias) => encabezados.includes(alias));
  if ((tiene('vence') || tiene('estado')) && !tiene('monto')) return 'pendientes';
  if (tiene('fecha') && tiene('monto')) return tiene('detalle') ? 'ventas' : 'cobros';
  return null;
}

// --- Qué pestaña corresponde a ventas, cobros y pendientes ---
const pedidos = $('Planillas a leer').all().map((item) => item.json);
const respuestas = $input.all().map((item) => item.json);
const pestanias = {};
pedidos.forEach((pedido, i) => {
  const hojas = respuestas[i]?.sheets ?? [];
  const compartida = pedido.papeles.length > 1;
  for (const { papel, gid } of pedido.papeles) {
    const porNombre = hojas.find((h) => normalizar(h.properties?.title).includes(papel));
    // En una planilla compartida, el link solo sirve si apunta a una pestaña distinta para cada cosa.
    const gidUnico = gid !== '' && pedido.papeles.filter((p) => p.gid === gid).length === 1;
    const porGid =
      gid !== '' && (!compartida || gidUnico)
        ? hojas.find((h) => String(h.properties?.sheetId) === gid)
        : undefined;
    // Por columnas, solo si hay una sola pestaña que encaje (si no, no se adivina).
    const candidatas = hojas.filter((h) => papelPorColumnas(h) === papel);
    const porColumnas = candidatas.length === 1 ? candidatas[0] : undefined;
    const hoja = compartida
      ? (porNombre ?? porGid ?? porColumnas)
      : (porGid ?? porNombre ?? hojas[0]);
    if (!hoja) {
      fallar(
        `No encontramos la pestaña de ${papel} en la planilla. Si usás una sola planilla para todo, ` +
          `poné cada cosa en una pestaña llamada «${titulo(papel)}».`,
      );
    }
    pestanias[papel] = hoja;
  }
});

// --- Leer las filas por nombre de columna ---

function filasDe(papel, necesarias) {
  const hoja = pestanias[papel];
  if (!hoja) return null;
  const filas = filasCrudas(hoja);
  if (filas.length === 0) return [];

  const encabezados = filas[0].map((celda) => normalizar(celda.texto));
  const columna = {};
  for (const [clave, alias] of Object.entries(ALIAS)) {
    const i = encabezados.findIndex((e) => alias.includes(e));
    if (i >= 0) columna[clave] = i;
  }
  const faltan = necesarias.filter((clave) => columna[clave] === undefined);
  if (faltan.length > 0) {
    fallar(
      `En la pestaña «${hoja.properties?.title}» falta la columna ` +
        faltan.map((c) => `«${titulo(c)}»`).join(' y ') +
        '. Fijate en la planilla modelo qué columnas lleva.',
    );
  }
  return filas
    .slice(1)
    .map((fila) => Object.fromEntries(Object.entries(columna).map(([clave, i]) => [clave, fila[i] ?? VACIA])));
}

// Fechas: las de verdad llegan como número de serie de Sheets (días desde el
// 30/12/1899); las escritas como texto se leen como día/mes/año.
function fecha(celda) {
  if (!celda) return null;
  if (typeof celda.numero === 'number' && celda.numero > 20000 && celda.numero < 80000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(celda.numero) * 86400000).toISOString().slice(0, 10);
  }
  let m = celda.texto.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = celda.texto.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

// Montos: si Sheets ya lo tiene como número, ese; si es texto, formato argentino ($ 12.300,50).
function monto(celda) {
  if (!celda) return 0;
  if (typeof celda.numero === 'number') return celda.numero;
  let t = celda.texto.replace(/[^\d.,-]/g, '');
  if (!t) return 0;
  const coma = t.lastIndexOf(',');
  const punto = t.lastIndexOf('.');
  if (coma > punto) t = t.replace(/\./g, '').replace(',', '.');
  else if (coma >= 0) t = t.replace(/,/g, '');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

const pesos = (n) =>
  '$ ' + n.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
const sumar = (filas) => Math.round(filas.reduce((s, f) => s + monto(f.monto), 0) * 100) / 100;
const delDia = (filas, dia) => filas.filter((f) => fecha(f.fecha) === dia);
const corto = (texto) => (texto.length > 80 ? texto.slice(0, 77) + '…' : texto);

// --- Ventas ---
const ventas = filasDe('ventas', ['fecha', 'monto']) ?? [];
const ventasHoy = delDia(ventas, hoy);
const ventasAyer = delDia(ventas, ayer);
const totalHoy = sumar(ventasHoy);
const totalAyer = sumar(ventasAyer);
const mayor = ventasHoy.reduce((m, f) => (!m || monto(f.monto) > monto(m.monto) ? f : m), null);

// --- Cobros (opcional) ---
const cobros = filasDe('cobros', ['fecha', 'monto']);
const cobrosHoy = cobros ? delDia(cobros, hoy) : [];

// --- Pendientes (opcional) ---
const TERMINADO = new Set([
  'hecho', 'hecha', 'listo', 'lista', 'terminado', 'terminada', 'completado', 'completada',
  'resuelto', 'resuelta', 'cerrado', 'cerrada', 'pagado', 'pagada', 'cobrado', 'cobrada',
  'entregado', 'entregada', 'ok', 'si',
]);
const pendientes = filasDe('pendientes', ['detalle']);
const abiertos = (pendientes ?? [])
  .filter((f) => !TERMINADO.has(normalizar(f.estado?.texto)))
  .map((f) => ({ detalle: corto(f.detalle?.texto || '(sin detalle)'), vence: fecha(f.vence) }));
const conVencimiento = (filtro) => abiertos.filter((p) => p.vence && filtro(p.vence));
const lista = (items) => ({ cantidad: items.length, ejemplos: items.slice(0, 5).map((p) => p.detalle) });

return [
  {
    json: {
      fecha: hoy,
      fechaTexto: new Intl.DateTimeFormat('es-AR', {
        timeZone: ZONA,
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })
        .format(ahora)
        .replace(',', ''),
      ventas: {
        cantidad: ventasHoy.length,
        total: totalHoy,
        totalTexto: pesos(totalHoy),
        ayer: { cantidad: ventasAyer.length, total: totalAyer, totalTexto: pesos(totalAyer) },
        variacionPorcentaje: totalAyer > 0 ? Math.round(((totalHoy - totalAyer) / totalAyer) * 100) : null,
        mayorVenta: mayor
          ? { montoTexto: pesos(monto(mayor.monto)), cliente: corto(mayor.cliente?.texto ?? '') }
          : null,
      },
      cobros: cobros ? { cantidad: cobrosHoy.length, total: sumar(cobrosHoy), totalTexto: pesos(sumar(cobrosHoy)) } : null,
      pendientes: pendientes
        ? {
            sinTerminar: abiertos.length,
            vencidos: lista(conVencimiento((v) => v < hoy)),
            vencenHoy: lista(conVencimiento((v) => v === hoy)),
            vencenManiana: lista(conVencimiento((v) => v === maniana)),
          }
        : null,
    },
  },
];
