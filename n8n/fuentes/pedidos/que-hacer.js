// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir presupuestos
// @incluir estados
// Qué hacer en esta vuelta con la planilla de pedidos:
// - Cada pedido cuyo «Estado» cambió desde el último aviso: aviso al cliente
//   (si elegiste avisarle y tiene mail). Se anota en «Último aviso» recién
//   cuando el mail salió (o si ese estado no lleva aviso). Los pedidos sin N°
//   reciben uno, y los que no tienen estado quedan «Nuevo».
// - Una vez por día, desde la hora elegida y solo si hay algo: la hoja de
//   preparación para vos (qué preparar y cuánto de cada producto), los envíos
//   demorados, los pedidos listos que nadie retiró y las entregas fallidas.
const MAX_AVISOS = 30;
const DIAS_SIN_ESTADO = 3;
const ESTADOS = {
  nuevo: ['nuevo', 'recibido', 'pendiente', 'a preparar'],
  preparacion: ['en preparacion', 'preparando', 'preparacion'],
  listo: ['listo', 'listo para retirar', 'para retirar', 'listo para enviar'],
  enviado: ['enviado', 'en camino', 'despachado'],
  entregado: ['entregado', 'retirado', 'finalizado'],
  fallido: ['no entregado', 'entrega fallida', 'fallido', 'devuelto'],
  cancelado: ['cancelado', 'anulado'],
};
const TITULOS = {
  nuevo: 'Nuevo',
  preparacion: 'En preparación',
  listo: 'Listo',
  enviado: 'Enviado',
  entregado: 'Entregado',
  fallido: 'No entregado',
  cancelado: 'Cancelado',
};
const ALIAS = {
  numero: ['n°', 'nº', 'n', 'no', 'numero', 'nro', 'numero de pedido', 'n° de pedido', 'nº de pedido'],
  fecha: ['fecha', 'fecha del pedido'],
  cliente: ['cliente', 'nombre'],
  mail: ['mail', 'email', 'e-mail', 'correo'],
  detalle: ['detalle', 'productos', 'items', 'descripcion'],
  estado: ['estado'],
  seguimiento: ['link de seguimiento', 'seguimiento', 'tracking', 'n° de seguimiento', 'numero de seguimiento'],
  ultimoAviso: ['ultimo aviso', 'avisado'],
  ultimoCambio: ['ultimo cambio', 'cambio de estado', 'fecha del estado'],
};
const config = $('Datos de la configuración').first().json;
const hoja = $('Elegir la pestaña').first().json.hoja;
const values = $('Leer los pedidos').first().json.values ?? [];
const { col, nuevas } = ubicarColumnas(values[0] ?? [], ALIAS, {
  obligatorias: [['detalle', '«Detalle»'], ['estado', '«Estado»']],
  agregables: [['numero', 'N°'], ['fecha', 'Fecha'], ['ultimoAviso', 'Último aviso'], ['ultimoCambio', 'Último cambio']],
  planilla: 'pedidos',
});
const primeraVez = nuevas.some((n) => n.titulo === 'Último aviso');
const { hoy, hora } = ahoraEnArgentina();
const diasDemora = Math.min(30, Math.max(1, Math.round(Number(config.diasDemora) || 3)));
const avisarCliente = config.avisarCliente === 'si' || config.avisarCliente === 'sinRecibido';
const empresa = config.empresa ?? '';

/** El aviso al cliente de cada estado (sin aviso: cancelado). */
function mensajeDe(estado, p) {
  const n = p.numero ? ` N° ${p.numero}` : '';
  const lineas = leerDetalle(p.detalle).map((i) => `${i.cantidad} x ${i.producto}`).join('\n');
  const hola = `Hola${p.cliente ? ` ${p.cliente.split(/\s+/)[0]}` : ''}:`;
  const firma = `\n\n¡Gracias!\n${empresa}`.trimEnd();
  switch (estado) {
    case 'nuevo':
      return config.avisarCliente === 'sinRecibido'
        ? null
        : { asunto: `Recibimos tu pedido${n}`, texto: `${hola}\n\nRecibimos tu pedido${n}:\n\n${lineas}\n\nTe avisamos cuando esté listo.${firma}` };
    case 'preparacion':
      return { asunto: `Estamos preparando tu pedido${n}`, texto: `${hola}\n\nYa estamos preparando tu pedido${n}. Te avisamos cuando esté listo.${firma}` };
    case 'listo':
      return {
        asunto: `Tu pedido${n} está listo`,
        texto: `${hola}\n\nTu pedido${n} ya está listo.${config.datosRetiro ? `\n\nPodés retirarlo en: ${config.datosRetiro}` : ''}${firma}`,
      };
    case 'enviado':
      return {
        asunto: `Tu pedido${n} está en camino`,
        texto: `${hola}\n\nTu pedido${n} ya salió y está en camino.${p.seguimiento ? `\n\nSeguimiento del envío: ${p.seguimiento}` : ''}${firma}`,
      };
    case 'entregado':
      return { asunto: `Tu pedido${n} fue entregado`, texto: `${hola}\n\nTu pedido${n} fue entregado. ¡Gracias por tu compra!\n\n${empresa}`.trimEnd() };
    case 'fallido':
      return {
        asunto: `No pudimos entregar tu pedido${n}`,
        texto: `${hola}\n\nHoy no pudimos entregar tu pedido${n}. Respondé este mail para coordinar una nueva entrega.\n\n${empresa}`.trimEnd(),
      };
    default:
      return null;
  }
}

const cambios = [];
const anotar = (fila, campo, valor) => cambios.push(celda(hoja, fila, col[campo], valor));
const veces = new Map();
const filas = values.slice(1).map((v, i) => ({
  fila: i + 2,
  numero: texto(v[col.numero]),
  fecha: fechaISO(v[col.fecha]),
  cliente: col.cliente === undefined ? '' : texto(v[col.cliente]),
  mail: col.mail === undefined ? '' : texto(v[col.mail]).toLowerCase(),
  detalle: texto(v[col.detalle]),
  estadoTexto: texto(v[col.estado]),
  seguimiento: col.seguimiento === undefined ? '' : texto(v[col.seguimiento]),
  ultimoAviso: texto(v[col.ultimoAviso]),
  ultimoCambio: fechaISO(v[col.ultimoCambio]),
}));
for (const f of filas) if (f.numero) veces.set(f.numero, (veces.get(f.numero) ?? 0) + 1);
let ultimoN = Math.max(0, ...filas.map((f) => (/^\d+$/.test(f.numero) ? Number(f.numero) : 0)));

const avisos = [];
const preparar = [];
const demorados = [];
const sinRetirar = [];
const fallidos = [];
const desconocidos = new Set();
let pendientes = 0;
for (const f of filas) {
  if (!f.detalle && !f.estadoTexto && !f.cliente) continue;
  let estado = estadoDe(f.estadoTexto, ESTADOS);
  // Sin estado, solo cuentan como pedido nuevo las filas de los últimos días: así se puede usar la
  // planilla de ventas de «Pago de Mercado Pago» (con la columna «Estado») sin que las ventas viejas
  // se vuelvan pedidos.
  if (estado === '' && (!f.detalle || (f.fecha && diasEntre(f.fecha, hoy) > DIAS_SIN_ESTADO))) continue;
  if (!f.numero) {
    do ultimoN++;
    while (veces.has(String(ultimoN)));
    f.numero = String(ultimoN);
    anotar(f.fila, 'numero', f.numero);
  }
  if (!f.fecha) {
    f.fecha = hoy;
    anotar(f.fila, 'fecha', hoy);
  }
  if (estado === '') {
    estado = 'nuevo';
    anotar(f.fila, 'estado', TITULOS.nuevo);
  }
  if (estado === null) {
    desconocidos.add(f.estadoTexto);
    continue;
  }
  const quien = `N° ${f.numero}${f.cliente ? ` (${f.cliente})` : ''}`;
  const ultimo = estadoDe(f.ultimoAviso, ESTADOS) ?? '';
  const mensaje = avisarCliente && mailValido(f.mail) && !(veces.get(f.numero) > 1) ? mensajeDe(estado, f) : null;
  const accion = queHacerConElEstado({ estado, ultimo, fecha: f.fecha, primeraVez, hoy, avisa: Boolean(mensaje) });
  if (accion === 'avisar' && avisos.length >= MAX_AVISOS) pendientes++;
  else if (accion === 'avisar') {
    avisos.push({
      fila: f.fila,
      quien,
      estado: TITULOS[estado],
      clave: clave('pedido', f.numero, ultimo || 'inicio', estado),
      para: f.mail,
      ...mensaje,
    });
  } else if (accion === 'anotar') {
    // La primera vez no sabemos desde cuándo está así: cuenta desde hoy (para las demoras).
    anotar(f.fila, 'ultimoAviso', TITULOS[estado]);
    anotar(f.fila, 'ultimoCambio', hoy);
  }
  // Para tu resumen del día (con la fecha del último cambio que había en la planilla).
  const desde = accion === 'nada' && f.ultimoCambio ? diasEntre(f.ultimoCambio, hoy) : 0;
  if (estado === 'nuevo' || estado === 'preparacion') preparar.push(f);
  else if (estado === 'enviado' && desde >= diasDemora) demorados.push(`${quien}: enviado hace ${plural(desde, 'día', 'días')}`);
  else if (estado === 'listo' && desde >= diasDemora) sinRetirar.push(`${quien}: listo hace ${plural(desde, 'día', 'días')}`);
  else if (estado === 'fallido') fallidos.push(quien);
}

// El resumen del día para vos: desde la hora elegida, una vez por día y solo si hay algo.
let resumen = null;
if (hora >= Number(config.hora ?? 9) && (preparar.length || demorados.length || sinRetirar.length || fallidos.length)) {
  const totales = new Map();
  for (const f of preparar) {
    for (const i of leerDetalle(f.detalle)) {
      const k = normalizar(i.producto);
      const t = totales.get(k) ?? { producto: i.producto, cantidad: 0 };
      t.cantidad += i.cantidad;
      totales.set(k, t);
    }
  }
  const lineas = ['Hola:', ''];
  if (preparar.length) {
    lineas.push(`Para preparar (${plural(preparar.length, 'pedido', 'pedidos')}):`, '');
    for (const f of preparar.slice(0, 40)) {
      lineas.push(`• N° ${f.numero}${f.cliente ? ` — ${f.cliente}` : ''}: ${leerDetalle(f.detalle).map((i) => `${i.cantidad} x ${i.producto}`).join(', ')}`);
    }
    if (preparar.length > 40) lineas.push(`… y ${preparar.length - 40} más.`);
    lineas.push('', 'En total:', ...[...totales.values()].sort((a, b) => b.cantidad - a.cantidad).map((t) => `• ${t.cantidad} x ${t.producto}`), '');
  }
  if (demorados.length) lineas.push(`Envíos que tardan más de ${plural(diasDemora, 'día', 'días')}:`, ...demorados.map((d) => `• ${d}`), '');
  if (sinRetirar.length) lineas.push('Pedidos listos que todavía no retiraron:', ...sinRetirar.map((d) => `• ${d}`), '');
  if (fallidos.length) lineas.push('Entregas que fallaron (coordiná una nueva):', ...fallidos.map((d) => `• ${d}`), '');
  if (desconocidos.size) lineas.push(`Estados que no conocemos (no avisamos nada): ${[...desconocidos].map((d) => `«${d}»`).join(', ')}.`, '');
  const partes = [
    preparar.length ? plural(preparar.length, 'pedido para preparar', 'pedidos para preparar') : '',
    demorados.length ? plural(demorados.length, 'envío demorado', 'envíos demorados') : '',
    fallidos.length ? plural(fallidos.length, 'entrega fallida', 'entregas fallidas') : '',
  ].filter(Boolean);
  resumen = {
    clave: clave('preparacion', hoy),
    para: config.destinatarios,
    asunto: `Pedidos de hoy: ${partes.join(', ') || 'pedidos sin retirar'}`,
    texto: lineas.join('\n').trimEnd(),
    preparar: preparar.length,
    demorados: demorados.length,
    sinRetirar: sinRetirar.length,
    fallidos: fallidos.length,
  };
}

return [
  {
    json: {
      hoja,
      columnas: col,
      nuevas: nuevas.map((n) => celda(hoja, 1, n.columna, n.titulo)),
      primeraVez,
      cambios,
      avisos,
      resumen,
      pendientes,
      desconocidos: [...desconocidos],
      ids: [...avisos.map((a) => a.clave), ...(resumen ? [resumen.clave] : [])].join(','),
    },
  },
];
