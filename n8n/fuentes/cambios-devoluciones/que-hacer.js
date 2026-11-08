// @incluir planillas
// @incluir celdas
// @incluir estados
// Qué hacer en esta vuelta con la planilla de cambios, devoluciones y garantías:
// - Cada solicitud cuyo «Estado» cambió desde el último aviso: aviso al
//   cliente (recibimos tu pedido, en revisión, aprobado con las instrucciones,
//   rechazado con tu respuesta, recibimos el producto, resuelto). Se anota en
//   «Último aviso» recién cuando el mail salió.
// - Cada solicitud nueva (también las que llegan por un Formulario de Google
//   conectado a la planilla): un aviso para vos, con el control del plazo
//   (días desde la compra contra el plazo de cada tipo). Nunca se rechaza
//   nada solo: decidís vos.
// - Una vez por día, desde la hora elegida: las que esperan respuesta hace
//   más de los días que elegiste.
const MAX_AVISOS = 30;
const DIAS_SIN_ESTADO = 3;
const ESTADOS = {
  pedido: ['pedido', 'solicitado', 'nuevo', 'recibido', 'pendiente'],
  revision: ['en revision', 'revisando'],
  aprobado: ['aprobado', 'aceptado'],
  rechazado: ['rechazado', 'no corresponde'],
  productoRecibido: ['producto recibido', 'recibimos el producto'],
  resuelto: ['resuelto', 'finalizado', 'cerrado', 'reintegrado', 'cambiado', 'reparado'],
};
const TITULOS = {
  pedido: 'Pedido',
  revision: 'En revisión',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
  productoRecibido: 'Producto recibido',
  resuelto: 'Resuelto',
};
const TIPOS = {
  cambio: ['cambio', 'cambio de producto', 'cambio de talle'],
  devolucion: ['devolucion', 'reintegro', 'reembolso', 'arrepentimiento'],
  garantia: ['garantia', 'reparacion', 'service', 'falla'],
};
const NOMBRE_TIPO = { cambio: 'cambio', devolucion: 'devolución', garantia: 'garantía' };
const ALIAS = {
  numero: ['n°', 'nº', 'n', 'no', 'numero', 'nro', 'numero de solicitud'],
  fecha: ['fecha', 'marca temporal', 'fecha de la solicitud'],
  cliente: ['cliente', 'nombre', 'nombre y apellido'],
  mail: ['mail', 'email', 'e-mail', 'correo', 'direccion de correo electronico'],
  producto: ['producto', 'articulo', 'que producto'],
  compra: ['fecha de compra', 'comprado el', 'fecha de la compra'],
  tipo: ['tipo', 'que necesitas', 'tipo de solicitud'],
  motivo: ['motivo', 'comentario del cliente', 'que paso', 'detalle'],
  estado: ['estado'],
  respuesta: ['respuesta', 'respuesta al cliente', 'mensaje al cliente'],
  ultimoAviso: ['ultimo aviso', 'avisado'],
  ultimoCambio: ['ultimo cambio', 'cambio de estado', 'fecha del estado'],
};
const config = $('Datos de la configuración').first().json;
const hoja = $('Elegir la pestaña').first().json.hoja;
const values = $('Leer las solicitudes').first().json.values ?? [];
const { col, nuevas } = ubicarColumnas(values[0] ?? [], ALIAS, {
  obligatorias: [['producto', '«Producto»']],
  agregables: [['numero', 'N°'], ['estado', 'Estado'], ['ultimoAviso', 'Último aviso'], ['ultimoCambio', 'Último cambio']],
  planilla: 'cambios y devoluciones',
});
const primeraVez = nuevas.some((n) => n.titulo === 'Último aviso');
const { hoy, hora } = ahoraEnArgentina();
const dias = (v, defecto, max) => Math.min(max, Math.max(0, Math.round(Number(v) || defecto)));
const PLAZOS = {
  cambio: dias(config.diasCambio, 30, 365),
  devolucion: dias(config.diasDevolucion, 10, 365),
  garantia: dias(config.diasGarantia, 180, 3650),
};
const diasRespuesta = dias(config.diasRespuesta, 3, 30) || 3;
const avisarCliente = config.avisarCliente === 'si';
const empresa = config.empresa ?? '';

/** El aviso al cliente de cada estado. */
function mensajeDe(estado, s) {
  const que = `tu pedido de ${NOMBRE_TIPO[s.tipo] ?? 'cambio o devolución'}${s.producto ? ` (${s.producto})` : ''}`;
  const n = s.numero ? ` N° ${s.numero}` : '';
  const hola = `Hola${s.cliente ? ` ${s.cliente.split(/\s+/)[0]}` : ''}:`;
  const fin = `\n\nCualquier duda, respondé este mail.\n\n${empresa}`.trimEnd();
  switch (estado) {
    case 'pedido':
      return { asunto: `Recibimos ${que}`, texto: `${hola}\n\nRecibimos ${que}${n}. Lo revisamos y te respondemos.${fin}` };
    case 'revision':
      return { asunto: `Estamos revisando ${que}`, texto: `${hola}\n\nEstamos revisando ${que}${n}. Te avisamos apenas tengamos una respuesta.${fin}` };
    case 'aprobado':
      return {
        asunto: `Aprobamos ${que}`,
        texto: `${hola}\n\nAprobamos ${que}${n}.${s.respuesta ? `\n\n${s.respuesta}` : ''}${config.instrucciones ? `\n\nCómo seguimos: ${config.instrucciones}` : ''}${fin}`,
      };
    case 'rechazado':
      return {
        asunto: `Sobre ${que}`,
        texto: `${hola}\n\nRevisamos ${que}${n} y esta vez no podemos aceptarlo.${s.respuesta ? `\n\n${s.respuesta}` : ''}\n\nSi querés que lo hablemos, respondé este mail.\n\n${empresa}`.trimEnd(),
      };
    case 'productoRecibido':
      return { asunto: 'Recibimos el producto', texto: `${hola}\n\nRecibimos el producto de ${que}${n}. Te avisamos cuando esté resuelto.${fin}` };
    case 'resuelto':
      return {
        asunto: `Listo: ${que}`,
        texto: `${hola}\n\n${que.charAt(0).toUpperCase()}${que.slice(1)}${n} ya quedó resuelto.${s.respuesta ? `\n\n${s.respuesta}` : ''}${fin}`,
      };
    default:
      return null;
  }
}

const cambios = [];
const anotar = (fila, campo, valor) => cambios.push(celda(hoja, fila, col[campo], valor));
const filas = values.slice(1).map((v, i) => ({
  fila: i + 2,
  numero: texto(v[col.numero]),
  fecha: fechaISO(v[col.fecha]),
  cliente: col.cliente === undefined ? '' : texto(v[col.cliente]),
  mail: col.mail === undefined ? '' : texto(v[col.mail]).toLowerCase(),
  producto: texto(v[col.producto]),
  compra: col.compra === undefined ? '' : fechaISO(v[col.compra]),
  tipo: col.tipo === undefined ? null : estadoDe(v[col.tipo], TIPOS),
  tipoTexto: col.tipo === undefined ? '' : texto(v[col.tipo]),
  motivo: col.motivo === undefined ? '' : texto(v[col.motivo]),
  estadoTexto: texto(v[col.estado]),
  respuesta: col.respuesta === undefined ? '' : texto(v[col.respuesta]),
  ultimoAviso: texto(v[col.ultimoAviso]),
  ultimoCambio: fechaISO(v[col.ultimoCambio]),
}));
const veces = new Map();
for (const f of filas) if (f.numero) veces.set(f.numero, (veces.get(f.numero) ?? 0) + 1);
let ultimoN = Math.max(0, ...filas.map((f) => (/^\d+$/.test(f.numero) ? Number(f.numero) : 0)));

/** El control del plazo: '' si está en plazo o no se puede saber. */
function fueraDePlazo(s) {
  if (!s.compra || !s.tipo) return '';
  const desde = diasEntre(s.compra, s.fecha || hoy);
  const plazo = PLAZOS[s.tipo];
  return desde > plazo ? `fuera de plazo: compró hace ${plural(desde, 'día', 'días')} y el plazo de ${NOMBRE_TIPO[s.tipo]} es de ${plural(plazo, 'día', 'días')}` : '';
}

const avisos = [];
const nuevasSolicitudes = [];
const sinResponder = [];
const desconocidos = new Set();
let pendientes = 0;
for (const f of filas) {
  if (!f.producto && !f.cliente && !f.estadoTexto) continue;
  let estado = estadoDe(f.estadoTexto, ESTADOS);
  if (estado === '' && f.fecha && diasEntre(f.fecha, hoy) > DIAS_SIN_ESTADO) continue;
  if (!f.numero) {
    do ultimoN++;
    while (veces.has(String(ultimoN)));
    f.numero = String(ultimoN);
    anotar(f.fila, 'numero', f.numero);
  }
  if (estado === '') {
    estado = 'pedido';
    anotar(f.fila, 'estado', TITULOS.pedido);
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
    avisos.push({ fila: f.fila, quien, estado: TITULOS[estado], clave: clave('cambio', f.numero, ultimo || 'inicio', estado), para: f.mail, ...mensaje });
  } else if (accion === 'anotar') {
    anotar(f.fila, 'ultimoAviso', TITULOS[estado]);
    anotar(f.fila, 'ultimoCambio', hoy);
  }
  // Una solicitud nueva: aviso para vos (una sola vez), con el control del plazo.
  if (!ultimo && !primeraVez && accion !== 'nada' && !(f.fecha && diasEntre(f.fecha, hoy) > DIAS_SIN_ESTADO + 27)) {
    nuevasSolicitudes.push({
      numero: f.numero,
      clave: clave('solicitud', f.numero),
      linea: `• ${quien}: ${f.tipoTexto || 'cambio o devolución'} de ${f.producto || '(sin producto)'}` +
        `${f.compra ? `, comprado el ${fechaTexto(f.compra)}` : ''}${f.motivo ? `. Motivo: ${f.motivo.replace(/\s+/g, ' ').slice(0, 300)}` : ''}` +
        `${fueraDePlazo(f) ? ` — ⚠ ${fueraDePlazo(f)}` : ''}${f.mail ? ` (${f.mail})` : ''}`,
      fuera: Boolean(fueraDePlazo(f)),
    });
  }
  const desde = accion === 'nada' && f.ultimoCambio ? diasEntre(f.ultimoCambio, hoy) : 0;
  if ((estado === 'pedido' || estado === 'revision') && desde >= diasRespuesta) sinResponder.push(`${quien}: ${TITULOS[estado].toLowerCase()} hace ${plural(desde, 'día', 'días')}`);
}

// Un aviso para vos por cada solicitud nueva, con su clave (si falla, sale en la vuelta siguiente).
const extras =
  config.avisarmeNuevas !== 'si'
    ? []
    : nuevasSolicitudes.map((s) => ({
        clave: s.clave,
        quien: 'vos',
        estado: 'nueva',
        numero: s.numero,
        para: config.destinatarios,
        asunto: `Pedido de cambio o devolución N° ${s.numero}${s.fuera ? ' (fuera de plazo)' : ''}`,
        texto: [
          'Hola:',
          '',
          'Llegó este pedido:',
          s.linea,
          '',
          ...(s.fuera ? ['Está fuera del plazo que configuraste: decidís vos (no rechazamos nada solos).', ''] : []),
          'Cambiá el «Estado» en la planilla (Aprobado, Rechazado, Producto recibido, Resuelto) y le avisamos al cliente.',
        ].join('\n'),
      }));

let resumen = null;
if (hora >= Number(config.hora ?? 9) && (sinResponder.length || desconocidos.size)) {
  resumen = {
    clave: clave('sinresponder', hoy),
    para: config.destinatarios,
    asunto: `${plural(sinResponder.length, 'pedido de cambio espera', 'pedidos de cambio esperan')} tu respuesta`,
    texto: [
      'Hola:',
      '',
      ...(sinResponder.length ? [`Estos pedidos esperan respuesta hace ${plural(diasRespuesta, 'día', 'días')} o más:`, ...sinResponder.map((s) => `• ${s}`), ''] : []),
      ...(desconocidos.size ? [`Estados que no conocemos (no avisamos nada): ${[...desconocidos].map((d) => `«${d}»`).join(', ')}.`] : []),
    ].join('\n').trim(),
    sinResponder: sinResponder.length,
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
      extras,
      resumen,
      pendientes,
      ids: [...avisos.map((a) => a.clave), ...extras.map((e) => e.clave), ...(resumen ? [resumen.clave] : [])].join(','),
    },
  },
];
