// @incluir planillas
// @incluir celdas
// @incluir estados
// @incluir grilla
// Qué hacer en esta vuelta con la planilla de reclamos:
// - Los reclamos que llegaron por WhatsApp o Instagram (la IA los marcó como
//   reclamo, o al cliente como disconforme) y por el formulario de tu web
//   (Seguimiento con IA les pone «Reclamo» en «Categoría») se suman a la
//   planilla, una sola vez cada uno (la clave queda anotada en la web).
// - Cada reclamo cuyo «Estado» cambió desde el último aviso: aviso al cliente,
//   si tiene mail (recibido, en revisión, resuelto o no corresponde, con tu
//   respuesta). Se anota en «Último aviso» recién cuando el mail salió.
// - Una vez por día, desde la hora elegida: los reclamos abiertos, cuántos
//   días llevan y cuáles pasaron el plazo para resolverlos.
const MAX_AVISOS = 30;
const MAX_NUEVOS = 30;
/** Del formulario, los reclamos de la última semana (así la primera vuelta no trae los viejos). */
const DIAS_FORMULARIO = 7;
const ESTADOS = {
  nuevo: ['nuevo', 'recibido', 'pendiente', 'abierto', 'sin revisar'],
  revision: ['en revision', 'revisando', 'en proceso', 'en curso'],
  resuelto: ['resuelto', 'solucionado', 'cerrado', 'finalizado'],
  rechazado: ['no corresponde', 'rechazado', 'desestimado'],
};
const TITULOS = { nuevo: 'Nuevo', revision: 'En revisión', resuelto: 'Resuelto', rechazado: 'No corresponde' };
const ALIAS = {
  numero: ['n°', 'nº', 'n', 'no', 'numero', 'nro', 'numero de reclamo'],
  fecha: ['fecha', 'marca temporal', 'fecha del reclamo'],
  cliente: ['cliente', 'nombre', 'nombre y apellido'],
  mail: ['mail', 'email', 'e-mail', 'correo', 'direccion de correo electronico'],
  telefono: ['telefono', 'tel', 'celular', 'whatsapp'],
  canal: ['canal', 'origen', 'medio', 'por donde'],
  detalle: ['detalle', 'reclamo', 'motivo', 'que paso', 'descripcion', 'mensaje'],
  estado: ['estado'],
  respuesta: ['respuesta', 'respuesta al cliente', 'solucion'],
  ultimoAviso: ['ultimo aviso', 'avisado'],
  ultimoCambio: ['ultimo cambio', 'cambio de estado', 'fecha del estado'],
};
const config = $('Datos de la configuración').first().json;
const hoja = $('Elegir la pestaña').first().json.hoja;
const values = $('Leer los reclamos').first().json.values ?? [];
const { col, nuevas } = ubicarColumnas(values[0] ?? [], ALIAS, {
  agregables: [
    ['numero', 'N°'], ['fecha', 'Fecha'], ['cliente', 'Cliente'], ['mail', 'Mail'], ['telefono', 'Teléfono'], ['canal', 'Canal'],
    ['detalle', 'Detalle'], ['estado', 'Estado'], ['respuesta', 'Respuesta'], ['ultimoAviso', 'Último aviso'], ['ultimoCambio', 'Último cambio'],
  ],
  planilla: 'reclamos',
});
const primeraVez = nuevas.some((n) => n.titulo === 'Último aviso');
const { hoy, hora } = ahoraEnArgentina();
const plazo = Math.min(60, Math.max(1, Math.round(Number(config.diasRespuesta) || 2)));
const avisarCliente = config.avisarCliente === 'si';
const empresa = config.empresa ?? '';

/** El aviso al cliente de cada estado. */
function mensajeDe(estado, r) {
  const n = `N° ${r.numero}`;
  const hola = `Hola${r.cliente && !r.cliente.startsWith('+') ? ` ${r.cliente.split(/\s+/)[0]}` : ''}:`;
  const fin = `\n\nSi querés agregar algo, respondé este mail.\n\n${empresa}`.trimEnd();
  const respuesta = r.respuesta ? `\n\n${r.respuesta}` : '';
  switch (estado) {
    case 'nuevo':
      return { asunto: `Recibimos tu reclamo (${n})`, texto: `${hola}\n\nRecibimos tu reclamo y quedó registrado con el ${n}. Lo vamos a revisar y te vamos a responder.${fin}` };
    case 'revision':
      return { asunto: `Estamos revisando tu reclamo (${n})`, texto: `${hola}\n\nEstamos revisando tu reclamo ${n}. Te avisamos apenas tengamos una respuesta.${respuesta}${fin}` };
    case 'resuelto':
      return { asunto: `Tu reclamo quedó resuelto (${n})`, texto: `${hola}\n\nTu reclamo ${n} quedó resuelto.${respuesta}\n\nGracias por avisarnos y por tu paciencia.${fin}` };
    case 'rechazado':
      return { asunto: `Sobre tu reclamo (${n})`, texto: `${hola}\n\nRevisamos tu reclamo ${n}.${respuesta}\n\nSi querés que lo hablemos, respondé este mail.${fin}` };
    default:
      return null;
  }
}

const cambios = [];
const anotar = (fila, campo, valor) => cambios.push(celda(hoja, fila, col[campo], valor));
const valor = (v, campo) => (col[campo] === undefined ? '' : texto(v[col[campo]]));
const filas = values.slice(1).map((v, i) => ({
  fila: i + 2,
  numero: valor(v, 'numero'),
  fecha: fechaISO(v[col.fecha]),
  cliente: valor(v, 'cliente'),
  mail: valor(v, 'mail').toLowerCase(),
  canal: valor(v, 'canal'),
  detalle: valor(v, 'detalle'),
  estadoTexto: valor(v, 'estado'),
  respuesta: valor(v, 'respuesta'),
  ultimoAviso: valor(v, 'ultimoAviso'),
}));
const veces = new Map();
for (const f of filas) if (f.numero) veces.set(f.numero, (veces.get(f.numero) ?? 0) + 1);
let ultimoN = Math.max(0, ...filas.map((f) => (/^\d+$/.test(f.numero) ? Number(f.numero) : 0)));

const avisos = [];
const abiertos = [];
const desconocidos = new Set();
let pendientes = 0;
for (const f of filas) {
  if (!f.detalle && !f.cliente && !f.estadoTexto) continue;
  let estado = estadoDe(f.estadoTexto, ESTADOS);
  if (!f.numero) {
    do ultimoN++;
    while (veces.has(String(ultimoN)));
    f.numero = String(ultimoN);
    anotar(f.fila, 'numero', f.numero);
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
    avisos.push({ fila: f.fila, quien, estado: TITULOS[estado], clave: clave('reclamo', f.numero, ultimo || 'inicio', estado), para: f.mail, ...mensaje });
  } else if (accion === 'anotar') {
    anotar(f.fila, 'ultimoAviso', TITULOS[estado]);
    anotar(f.fila, 'ultimoCambio', hoy);
  }
  if (estado === 'nuevo' || estado === 'revision') {
    const dias = f.fecha ? Math.max(0, diasEntre(f.fecha, hoy)) : null;
    abiertos.push({ quien, dias, atrasado: dias !== null && dias >= plazo, estado: TITULOS[estado], detalle: f.detalle, canal: f.canal });
  }
}

// Los reclamos nuevos de WhatsApp, Instagram y el formulario (cada uno con su clave: se suman una sola vez).
const nuevos = [];
const corto = (t, max = 500) => texto(t).replace(/\s+/g, ' ').slice(0, max);
const porMensajes = $('Reclamos por mensajes');
if (porMensajes.isExecuted) {
  for (const m of porMensajes.first().json.reclamos ?? []) {
    const whatsapp = m.canal === 'whatsapp';
    nuevos.push({
      clave: clave('reclamo', 'msj', m.id),
      origen: whatsapp ? 'WhatsApp' : 'Instagram',
      valores: {
        // La fecha del mensaje llega en UTC: va la de Argentina.
        fecha: Number.isFinite(Date.parse(m.fecha)) ? new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date(m.fecha)) : hoy,
        cliente: seguro(corto(m.nombre, 120) || (whatsapp ? `+${m.contacto}` : 'Cliente de Instagram')),
        mail: '',
        // Con apóstrofo: el teléfono queda como texto.
        telefono: whatsapp ? `'+${m.contacto}` : '',
        canal: whatsapp ? 'WhatsApp' : 'Instagram',
        detalle: seguro(corto(m.texto)),
      },
    });
  }
}
let problemaContactos = '';
const contactos = $('Leer los contactos');
if (contactos.isExecuted) {
  const leida = contactos.first().json;
  if (leida.error) problemaContactos = String(leida.error.message ?? leida.error).slice(0, 200);
  else {
    const gid = String(config.contactosGid ?? '');
    const hojas = leida.sheets ?? [];
    const conCategoria = (h) => columnas(filasDeGrilla(h)[0] ?? [], { categoria: ['categoria'] }).categoria !== undefined;
    const elegida = (gid && hojas.find((h) => String(h.properties?.sheetId) === gid)) || hojas.find(conCategoria);
    const lista = elegida ? filasDeGrilla(elegida) : [];
    const c = columnas(lista[0] ?? [], {
      fecha: ['fecha', 'marca temporal'],
      nombre: ['nombre', 'cliente', 'nombre y apellido'],
      mail: ['email', 'mail', 'e-mail', 'correo'],
      telefono: ['telefono', 'tel', 'celular', 'whatsapp'],
      mensaje: ['mensaje', 'consulta', 'comentario', 'comentarios'],
      categoria: ['categoria'],
    });
    if (!elegida || c.categoria === undefined) {
      problemaContactos = 'no tiene la columna «Categoría» (la completa Seguimiento de clientes nuevos con el análisis con IA)';
    } else {
      for (const v of lista.slice(1)) {
        const celdaDe = (k) => (c[k] === undefined ? '' : v[c[k]]);
        if (normalizar(celdaDe('categoria')) !== 'reclamo') continue;
        const fecha = fechaISO(celdaDe('fecha'));
        if (!fecha || diasEntre(fecha, hoy) > DIAS_FORMULARIO) continue;
        const mail = texto(celdaDe('mail')).toLowerCase();
        const detalle = corto(celdaDe('mensaje'));
        const tel = texto(celdaDe('telefono'));
        nuevos.push({
          clave: clave('reclamo', 'form', huellaTexto(`${fecha}|${mail}|${detalle}`)),
          origen: 'tu formulario',
          valores: {
            fecha,
            cliente: seguro(corto(celdaDe('nombre'), 120)),
            mail: mailValido(mail) ? mail : '',
            telefono: tel ? `'${tel}` : '',
            canal: 'Formulario',
            detalle: seguro(detalle),
          },
        });
      }
    }
  }
}
const nuevosAhora = nuevos.slice(0, MAX_NUEVOS);
pendientes += nuevos.length - nuevosAhora.length;

let resumen = null;
if (hora >= Number(config.hora ?? 9) && (abiertos.length || desconocidos.size)) {
  const atrasados = abiertos.filter((a) => a.atrasado);
  const linea = (a) =>
    `• ${a.quien}: ${a.estado.toLowerCase()}${a.dias === null ? '' : `, hace ${plural(a.dias, 'día', 'días')}`}${a.atrasado ? ' ⚠' : ''}` +
    `${a.canal ? ` · ${a.canal}` : ''}${a.detalle ? ` — ${a.detalle.slice(0, 140)}` : ''}`;
  abiertos.sort((x, y) => (y.dias ?? -1) - (x.dias ?? -1));
  resumen = {
    clave: clave('reclamos', hoy),
    para: config.destinatarios,
    asunto: atrasados.length
      ? `${plural(abiertos.length, 'reclamo abierto', 'reclamos abiertos')} (${atrasados.length} fuera de plazo)`
      : `${plural(abiertos.length, 'reclamo abierto', 'reclamos abiertos')}`,
    texto: [
      'Hola:',
      '',
      ...(abiertos.length
        ? [
            `Estos reclamos todavía no están resueltos${atrasados.length ? ` (⚠ = llevan ${plural(plazo, 'día', 'días')} o más)` : ''}:`,
            ...abiertos.slice(0, 50).map(linea),
            ...(abiertos.length > 50 ? [`…y ${abiertos.length - 50} más.`] : []),
            '',
            'Cuando lo resuelvas, poné «Resuelto» en «Estado» (y lo que le quieras decir en «Respuesta»): le avisamos al cliente.',
          ]
        : []),
      ...(desconocidos.size ? ['', `Estados que no conocemos (no avisamos nada): ${[...desconocidos].map((d) => `«${d}»`).join(', ')}.`] : []),
    ].join('\n').trim(),
    abiertos: abiertos.length,
    atrasados: atrasados.length,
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
      extras: [],
      resumen,
      nuevos: nuevosAhora,
      // Donde se agregan los reclamos nuevos: después de la última fila y del último N°.
      ultimaFila: Math.max(1, values.length),
      ultimoN,
      pendientes,
      problemaContactos,
      ids: [...avisos.map((a) => a.clave), ...(resumen ? [resumen.clave] : []), ...nuevosAhora.map((r) => r.clave)].join(','),
    },
  },
];
