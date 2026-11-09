// @incluir planillas
// @incluir turnos
// Los turnos de mañana que no están cancelados, con el recordatorio listo
// para cada cliente y, si la empresa tiene la página de reservas, el link
// para confirmar que va, cambiarlo o cancelarlo. Si la empresa lo pidió,
// también el mensaje para los clientes que vinieron ayer (cómo les fue, con
// el link para dejar una reseña). Las claves (fecha, hora y mail) evitan
// mandar dos veces lo mismo. La lista de espera no son turnos.
const config = $('Datos de la configuración').first().json;
const filas = $('Leer los turnos').first().json.values ?? [];
const col = columnas(filas[0], ALIAS_TURNOS);
for (const [c, nombre] of [['fecha', '«Fecha»'], ['mail', '«Mail»']]) {
  if (col[c] === undefined) {
    throw new Error(`vz: En tu planilla de turnos falta la columna ${nombre}. Fijate en la planilla modelo qué columnas lleva.`);
  }
}

// Los links que firmó la web, en el mismo orden que los turnos que se le pasaron.
const pedidos = $('Turnos para los links').first().json.turnos ?? [];
const respuesta = $('Pedir los links').first().json;
const links = new Map(pedidos.map((t, i) => [`${t.fecha}|${t.hora}|${t.mail}`, String(respuesta.links?.[i] ?? '')]));

const manana = hoyISO(1);
const ayer = hoyISO(-1);
const completar = (t, datos, fecha) =>
  String(t ?? '')
    .replace(/\{cliente\}/g, datos.cliente)
    .replace(/\{fecha\}/g, fechaLinda(fecha))
    .replace(/\{hora\}/g, datos.hora || 'la hora acordada')
    .replace(/\{servicio\}/g, datos.servicio || 'tu turno')
    .replace(/\{empresa\}/g, config.empresa ?? '');

// El mensaje de después del turno (si la empresa no cambió los textos, los de siempre).
const despues = config.despues === 'si';
const ASUNTO_DESPUES = '¿Cómo te fue, {cliente}?';
const TEXTO_DESPUES =
  'Hola {cliente}:\n\nGracias por venir ayer a {empresa}. ¿Cómo te fue con {servicio}? Si querés, contanos respondiendo este mail.\n\nY si te gustó, nos ayudaría mucho que nos dejes una reseña: {linkResena}\n\n¡Te esperamos la próxima!\n{empresa}';
const linkResena = texto(config.linkResena);
// Sin link de reseña, el renglón que lo tiene no va.
const conResena = (t) =>
  linkResena ? t.replace(/\{linkResena\}/g, linkResena) : t.replace(/^.*\{linkResena\}.*\n?/gm, '').replace(/\n{3,}/g, '\n\n').trim();

let turnos = 0;
let cancelados = 0;
let conLinkDeTurno = 0;
const sinMail = [];
const candidatos = [];
const despuesCandidatos = [];
for (const fila of filas.slice(1)) {
  const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
  const fecha = fechaISO(celda('fecha'));
  const estado = normalizar(celda('estado'));
  if ((fecha !== manana && !(despues && fecha === ayer)) || ESPERA.test(estado)) continue;
  // La hora puede venir en su columna o junto con la fecha.
  const hora = horaDe(col.hora === undefined ? celda('fecha') : celda('hora'));
  const nombre = texto(celda('cliente'));
  const datos = { cliente: nombre.split(/\s+/)[0] || 'cliente', hora, servicio: texto(celda('servicio')) };
  const mail = texto(celda('mail'));

  if (fecha === ayer) {
    // Después del turno: solo si vino (ni cancelado ni ausente) y tiene mail.
    if (CANCELADO.test(estado) || AUSENTE.test(estado) || !mailValido(mail)) continue;
    despuesCandidatos.push({
      clave: clave('despues', ayer, hora, mail),
      tipo: 'despues',
      para: mail,
      nombre: nombre || mail,
      hora,
      asunto: completar(config.asuntoDespues || ASUNTO_DESPUES, datos, ayer),
      texto: conResena(completar(config.textoDespues || TEXTO_DESPUES, datos, ayer)),
    });
    continue;
  }

  turnos++;
  if (CANCELADO.test(estado)) {
    cancelados++;
    continue;
  }
  if (!mailValido(mail)) {
    sinMail.push(nombre || 'un cliente');
    continue;
  }
  const link = links.get(`${manana}|${hora}|${mail.toLowerCase()}`) ?? '';
  if (link) conLinkDeTurno++;
  candidatos.push({
    clave: clave('turno', manana, hora, mail),
    tipo: 'recordatorio',
    para: mail,
    nombre: nombre || mail,
    hora,
    asunto: sinLink(completar(config.asunto, datos, manana)),
    texto: conLink(completar(config.texto, datos, manana), link, 'Para confirmar que venís, cambiar el horario o cancelarlo:'),
  });
}
candidatos.sort((a, b) => a.hora.localeCompare(b.hora));
const todos = [...candidatos, ...despuesCandidatos];

return [
  {
    json: {
      manana,
      ayer,
      turnos,
      cancelados,
      sinMail,
      conLinkDeTurno,
      candidatos: todos,
      ids: todos.map((c) => c.clave).join(','),
    },
  },
];
