// @incluir planillas
// @incluir celdas
// Qué hacer en esta vuelta con cada cobro de la planilla, según su «Estado»:
// - «Generar»: si tiene concepto y monto, creamos su link de pago de Mercado
//   Pago (vence a los días que elegiste, o en la fecha de «Vence») y se lo
//   mandamos al cliente si tiene mail. Si le falta algo, queda en «Revisar»
//   con el motivo en «Comentario».
// - «Esperando pago»: buscamos en Mercado Pago si ya se pagó (por su
//   «Referencia»); si no, le recordamos una vez y, pasado «Vence», queda
//   «Vencido».
const MAX_LINKS = 20;
const MAX_BUSQUEDAS = 30;
const ALIAS = {
  cliente: ['cliente', 'nombre'],
  mail: ['mail', 'email', 'e-mail', 'correo', 'mail del cliente'],
  concepto: ['concepto', 'detalle', 'descripcion', 'producto', 'item'],
  monto: ['monto', 'importe', 'total', 'precio'],
  estado: ['estado'],
  link: ['link', 'link de pago', 'enlace'],
  referencia: ['referencia', 'referencia externa'],
  creado: ['creado el', 'creado'],
  vence: ['vence', 'vencimiento', 'valido hasta'],
  pagado: ['pagado el', 'fecha de pago'],
  operacion: ['n° de operacion', 'nº de operacion', 'numero de operacion', 'operacion', 'id del pago'],
  comentario: ['comentario', 'comentarios', 'notas'],
};
const config = $('Datos de la configuración').first().json;
const hoja = $('Elegir la pestaña').first().json.hoja;
const values = $('Leer los cobros').first().json.values ?? [];
const { col, nuevas } = ubicarColumnas(values[0] ?? [], ALIAS, {
  obligatorias: [['concepto', '«Concepto»'], ['monto', '«Monto»'], ['estado', '«Estado»']],
  agregables: [
    ['cliente', 'Cliente'],
    ['mail', 'Mail'],
    ['link', 'Link'],
    ['referencia', 'Referencia'],
    ['creado', 'Creado el'],
    ['vence', 'Vence'],
    ['pagado', 'Pagado el'],
    ['operacion', 'N° de operación'],
    ['comentario', 'Comentario'],
  ],
  planilla: 'links de pago',
});
const hoy = hoyISO();
const diasVence = Math.min(30, Math.max(1, Math.round(Number(config.diasVence) || 7)));

const cambios = [];
const aRevisar = [];
const quien = (f) => `fila ${f.fila}${f.cliente ? ` (${f.cliente})` : ''}`;
const revisar = (f, motivo) => {
  cambios.push(celda(hoja, f.fila, col.estado, 'Revisar'), celda(hoja, f.fila, col.comentario, motivo));
  aRevisar.push(`${quien(f)}: ${motivo}`);
};

const generar = [];
const esperando = [];
let pendientes = 0;
values.slice(1).forEach((v, i) => {
  const f = {
    fila: i + 2,
    cliente: texto(v[col.cliente]),
    mail: texto(v[col.mail]).toLowerCase(),
    concepto: texto(v[col.concepto]).replace(/\s+/g, ' '),
    monto: numero(v[col.monto]),
    estado: normalizar(v[col.estado]),
    link: texto(v[col.link]),
    ref: texto(v[col.referencia]),
    creado: fechaISO(v[col.creado]),
    vence: fechaISO(v[col.vence]),
    comentario: texto(v[col.comentario]),
  };
  if (f.estado === 'generar') {
    if (generar.length >= MAX_LINKS) return void pendientes++;
    if (!f.concepto) return revisar(f, 'No creamos el link: falta el concepto (qué se paga).');
    if (f.monto === null || f.monto <= 0) return revisar(f, 'No creamos el link: falta el monto (o no es mayor que cero).');
    if (f.mail && !mailValido(f.mail)) return revisar(f, 'No creamos el link: el mail no es válido.');
    if (f.vence && f.vence < hoy) return revisar(f, 'No creamos el link: la fecha de «Vence» ya pasó.');
    generar.push({
      fila: f.fila,
      // La referencia propia: con ella encontramos el pago en Mercado Pago.
      ref: `vzl-${hoy.replace(/-/g, '')}-${f.fila}-${Math.random().toString(36).slice(2, 7)}`,
      cliente: f.cliente,
      mail: f.mail,
      concepto: f.concepto,
      monto: Math.round(f.monto * 100) / 100,
      vence: f.vence || sumarDias(hoy, diasVence),
      limpiarComentario: /^No (creamos|pudimos crear) el link/.test(f.comentario),
    });
  } else if (f.estado === 'esperando pago') {
    if (!/^[A-Za-z0-9_.:-]{1,64}$/.test(f.ref)) return revisar(f, 'No sabemos qué pago buscar: falta la «Referencia» del link.');
    if (esperando.length >= MAX_BUSQUEDAS) return void pendientes++;
    esperando.push({ ...f, mail: mailValido(f.mail) ? f.mail : '' });
  }
});

return [
  {
    json: {
      hoja,
      columnas: col,
      nuevas: nuevas.map((n) => celda(hoja, 1, n.columna, n.titulo)),
      cambios,
      aRevisar,
      generar,
      esperando,
      pendientes,
    },
  },
];
