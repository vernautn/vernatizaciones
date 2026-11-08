// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir presupuestos
// El presupuesto que pide la web (por su N°). «ver»: lo que muestra la página
// del link (el mail va solo para que la web compruebe la firma del link; no
// se muestra). «responder»: si sigue pendiente (enviado y sin vencer), se
// anota «Aceptado» o «Rechazado», cuándo y el comentario del cliente, y se te
// avisa. Si no, se le dice a la web por qué no.
const pedido = $('Qué pide la web').first().json;
const config = $('Datos de la configuración').first().json;
const hoja = $('Elegir la pestaña').first().json.hoja;
const precios = $('Leer la lista de precios').isExecuted
  ? listaDePrecios($('Leer la lista de precios').first().json, config.preciosGid)
  : [];
const { col, nuevas, filas } = leerPresupuestos($('Leer los presupuestos').first().json.values ?? []);
const hoy = hoyISO();
const no = (motivo, extra = {}) => [{ json: { anotar: false, respuesta: { ok: false, motivo, ...extra } } }];

const encontrados = pedido.numero ? filas.filter((f) => f.numero === pedido.numero) : [];
if (encontrados.length !== 1) return no('no-existe');
const f = encontrados[0];

const lineas = lineasDe(f.detalle, f.total, precios);
const estado =
  f.estado === 'enviado'
    ? f.vence && f.vence < hoy
      ? 'vencido'
      : 'pendiente'
    : ['aceptado', 'rechazado', 'vencido'].includes(f.estado)
      ? f.estado
      : 'en-revision';
const presupuesto = {
  numero: f.numero,
  fecha: f.fecha,
  cliente: f.cliente,
  mail: f.mail,
  items: lineas.items,
  total: f.total ?? lineas.suma,
  vence: f.vence,
  estado,
  respondido: f.respondido,
  empresa: config.empresa ?? '',
};
if (pedido.accion === 'ver') return [{ json: { anotar: false, respuesta: { ok: true, presupuesto } } }];

// Responder.
if (!pedido.respuesta) return no('invalido');
if (estado !== 'pendiente') return no(estado, { presupuesto });
const acepta = pedido.respuesta === 'aceptar';
const ahora = new Intl.DateTimeFormat('sv-SE', {
  timeZone: ZONA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
}).format(new Date());
const data = [
  ...nuevas.map((n) => celda(hoja, 1, n.columna, n.titulo)),
  celda(hoja, f.fila, col.estado, acepta ? 'Aceptado' : 'Rechazado'),
  celda(hoja, f.fila, col.respondido, ahora),
  ...(pedido.comentario ? [celda(hoja, f.fila, col.comentario, seguro(`Del cliente: ${pedido.comentario}`))] : []),
];

const quien = f.cliente || f.mail;
const verbo = acepta ? 'aceptó' : 'rechazó';
const total = presupuesto.total === null ? '' : ` por ${pesos(presupuesto.total)}`;
const aviso = {
  asunto: `${quien} ${verbo} el presupuesto N° ${f.numero}`,
  texto: [
    `${quien} ${verbo} el presupuesto N° ${f.numero}${total}.`,
    pedido.comentario ? `Su comentario: «${pedido.comentario}»` : '',
    acepta ? 'Ahora te toca coordinar con el cliente la entrega y el cobro.' : '',
    `Ya quedó anotado en tu planilla: https://docs.google.com/spreadsheets/d/${config.planilla}`,
    'Si respondés este mail, le escribís al cliente.',
  ].filter(Boolean).join('\n\n'),
  responderA: f.mail,
};
return [
  {
    json: {
      anotar: true,
      cuerpo: { valueInputOption: 'USER_ENTERED', data },
      respuesta: { ok: true, estado: acepta ? 'aceptado' : 'rechazado' },
      aviso,
      detalle: `${quien} ${verbo} el presupuesto N° ${f.numero}${total}${pedido.comentario ? `: «${pedido.comentario}»` : ''}.`,
    },
  },
];
