// @incluir planillas
// @incluir celdas
// @incluir turnos
// Lo que pide el cliente desde el link de su turno (app/turno): verlo,
// confirmar que va, cancelarlo o cambiarlo de día u hora. El turno se busca en
// la planilla por día, hora y mail (la web ya revisó la firma del link). Sale
// qué anotar en la planilla, qué hacer en tu calendario, qué responderle a la
// web y los mails (al cliente, para vos y, si se canceló, a la lista de espera
// de ese día).
const config = $('Datos de la configuración').first().json;
const pedido = $('Pedido de reserva').first().json.body ?? {};
const accion = $input.first().json.accion;
const hoja = $('Elegir la pestaña').first().json.hoja;
const values = $('Leer los turnos').first().json.values ?? [];
const { col, nuevas } = ubicarColumnas(values[0] ?? [], ALIAS_TURNOS, {
  obligatorias: [['fecha', '«Fecha»'], ['mail', '«Mail»']],
  agregables: [['estado', 'Estado']],
  planilla: 'turnos',
});
const duracion = (Number(config.duracion) || 30) * 60000;
const empresa = config.empresa ?? '';
// Si el cliente responde un mail nuestro, le llega a la empresa.
const avisos = String(config.emailAviso ?? '').split(',')[0].trim();
const una = (v) => (v === undefined ? '' : v);

const turnos = values.slice(1).map((v, i) => {
  const celdaDe = (c) => (col[c] === undefined ? '' : una(v[col[c]]));
  const estado = texto(celdaDe('estado'));
  return {
    fila: i + 2,
    fecha: fechaISO(celdaDe('fecha')),
    hora: horaDe(col.hora === undefined ? celdaDe('fecha') : celdaDe('hora')),
    cliente: texto(celdaDe('cliente')),
    mail: texto(celdaDe('mail')).toLowerCase(),
    servicio: texto(celdaDe('servicio')),
    estado,
    cancelado: CANCELADO.test(normalizar(estado)),
    espera: ESPERA.test(normalizar(estado)),
    confirmado: CONFIRMADO.test(normalizar(estado)),
  };
});
const fecha = texto(pedido.fecha);
const hora = texto(pedido.hora);
const enEseHorario = turnos.filter((t) => t.fecha === fecha && t.hora === hora && !t.espera);
const solo = (respuesta) => [{ json: { cambia: false, respuesta } }];

if (accion === 'ver') {
  return solo({
    ok: true,
    turnos: enEseHorario.map((t) => ({
      mail: t.mail,
      cliente: t.cliente,
      servicio: t.servicio,
      cancelado: t.cancelado,
      confirmado: t.confirmado,
    })),
  });
}

const mail = texto(pedido.mail).toLowerCase();
// Si hay dos filas iguales, la que no está cancelada.
const turno = enEseHorario.filter((t) => t.mail === mail).sort((a, b) => Number(a.cancelado) - Number(b.cancelado))[0];
if (!turno) return solo({ ok: false, motivo: 'no-existe' });
if (turno.cancelado) return solo({ ok: false, motivo: 'cancelado' });
const inicio = enArgentinaMs(turno.fecha, turno.hora);
if (inicio < Date.now()) return solo({ ok: false, motivo: 'paso' });

const nombre = turno.cliente.split(/\s+/)[0] || 'cliente';
const cuando = `${fechaLinda(turno.fecha)} a las ${turno.hora}`;
const que = turno.servicio ? ` (${turno.servicio})` : '';
const cambios = [];
const mails = [];
const anotar = (fila, campo, valor) => cambios.push(celda(hoja, fila, col[campo], valor));
const conZona = (ms) => `${new Date(ms - 3 * 3600000).toISOString().slice(0, 19)}-03:00`;

// El evento del turno en tu calendario: a esa hora y con el mail del cliente (los viejos, en la descripción).
const eventos = $('Leer tu calendario').first().json.items ?? [];
const evento = eventos.find((e) => {
  if (e.status === 'cancelled' || !e.start?.dateTime || Date.parse(e.start.dateTime) !== inicio) return false;
  const marca = String(e.extendedProperties?.private?.vzMail ?? '').toLowerCase();
  return marca ? marca === mail : String(e.description ?? '').toLowerCase().includes(mail);
});
const EVENTOS = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
let calendario = { metodo: '', url: '', cuerpo: {} };
let respuesta;
let detalle;

if (accion === 'confirmar') {
  // Ya estaba confirmado (por ejemplo, tocó dos veces el botón): no hay nada que anotar.
  if (turno.confirmado) return solo({ ok: true, estado: 'confirmado' });
  anotar(turno.fila, 'estado', 'Confirmado');
  respuesta = { ok: true, estado: 'confirmado' };
  detalle = `${turno.cliente || mail} confirmó su turno del ${cuando}${que}.`;
} else if (accion === 'cancelar') {
  anotar(turno.fila, 'estado', 'Cancelado');
  if (evento) calendario = { metodo: 'DELETE', url: `${EVENTOS}/${encodeURIComponent(evento.id)}`, cuerpo: {} };
  respuesta = { ok: true, estado: 'cancelado' };
  detalle = `${turno.cliente || mail} canceló su turno del ${cuando}${que}.`;
  const linkReservas = texto(pedido.linkReservas);
  mails.push(
    {
      tipo: 'cliente',
      para: mail,
      responderA: avisos,
      asunto: `Cancelaste tu turno del ${cuando}`,
      texto: `Hola ${nombre}:\n\nTu turno del ${cuando}${que} quedó cancelado.${linkReservas ? `\n\nSi querés sacar otro, elegí el día y la hora acá:\n${linkReservas}` : ''}\n\n${empresa}`.trim(),
    },
    {
      tipo: 'empresa',
      para: config.emailAviso,
      responderA: mail,
      asunto: `Turno cancelado: ${turno.cliente || mail}, ${cuando}`,
      texto: `${turno.cliente || mail} canceló su turno del ${cuando}${que} desde el link del mail. Ya está «Cancelado» en tu planilla${evento ? ' y lo sacamos de tu Google Calendar' : ''}, y el horario quedó libre en tu página de reservas.`,
    },
  );
  // La lista de espera de ese día: a todos, el primero que reserva se lo queda.
  if (linkReservas) {
    for (const t of turnos) {
      if (!t.espera || t.fecha !== turno.fecha || !mailValido(t.mail) || t.mail === mail) continue;
      mails.push({
        tipo: 'espera',
        responderA: avisos,
        clave: clave('espera', turno.fecha, turno.hora, t.mail),
        para: t.mail,
        asunto: `Se liberó un turno el ${fechaLinda(turno.fecha)} a las ${turno.hora}`,
        texto: `Hola ${t.cliente.split(/\s+/)[0] || ''}:\n\nTe anotaste en la lista de espera de ${empresa} para el ${fechaLinda(turno.fecha)}. Se liberó el turno de las ${turno.hora}: si lo querés, reservalo acá (se lo queda el primero que lo reserva):\n${linkReservas}\n\n${empresa}`.replace('Hola :', 'Hola:'),
      });
    }
  }
} else if (accion === 'cambiar') {
  const nueva = { fecha: texto(pedido.nueva?.fecha), hora: texto(pedido.nueva?.hora) };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nueva.fecha) || !/^\d{2}:\d{2}$/.test(nueva.hora)) {
    throw new Error('El pedido de cambio no trae el día y la hora nuevos.');
  }
  const desde = enArgentinaMs(nueva.fecha, nueva.hora);
  const hasta = desde + duracion;
  // Lo ocupado sin el turno que se está cambiando (su fila y su evento ocupan el mismo horario).
  const ocupados = ($input.first().json.ocupados ?? []).filter((o) => !(o.inicio === inicio && o.fin === inicio + duracion));
  if (ocupados.some((o) => o.inicio < hasta && desde < o.fin)) return solo({ ok: false, motivo: 'ocupado' });
  anotar(turno.fila, 'fecha', nueva.fecha);
  if (col.hora !== undefined) anotar(turno.fila, 'hora', nueva.hora);
  // Con el horario nuevo, vuelve a «Reservado» (si había confirmado, era para el otro horario).
  anotar(turno.fila, 'estado', 'Reservado');
  const horario = { start: { dateTime: conZona(desde), timeZone: ZONA }, end: { dateTime: conZona(hasta), timeZone: ZONA } };
  calendario = evento
    ? { metodo: 'PATCH', url: `${EVENTOS}/${encodeURIComponent(evento.id)}`, cuerpo: horario }
    : {
        metodo: 'POST',
        url: EVENTOS,
        cuerpo: {
          summary: `${turno.servicio || 'Turno'}: ${turno.cliente || mail}`,
          description: `Turno cambiado desde el link del mail.\nCliente: ${turno.cliente}\nMail: ${mail}`,
          ...horario,
          extendedProperties: { private: { vzMail: mail } },
        },
      };
  const nuevoCuando = `${fechaLinda(nueva.fecha)} a las ${nueva.hora}`;
  respuesta = { ok: true, estado: 'cambiado', fecha: nueva.fecha, hora: nueva.hora };
  detalle = `${turno.cliente || mail} cambió su turno${que}: del ${cuando} al ${nuevoCuando}.`;
  const completar = (t) =>
    String(t ?? '')
      .replace(/\{cliente\}/g, nombre)
      .replace(/\{fecha\}/g, fechaLinda(nueva.fecha))
      .replace(/\{hora\}/g, nueva.hora)
      .replace(/\{servicio\}/g, turno.servicio || 'tu turno')
      .replace(/\{empresa\}/g, empresa);
  mails.push(
    {
      tipo: 'cliente',
      para: mail,
      responderA: avisos,
      asunto: sinLink(completar(config.asunto)),
      texto: conLink(completar(config.texto), texto(pedido.link), 'Si necesitás cambiarlo o cancelarlo, hacelo desde acá:'),
    },
    {
      tipo: 'empresa',
      para: config.emailAviso,
      responderA: mail,
      asunto: `Turno cambiado: ${turno.cliente || mail}, ahora ${nuevoCuando}`,
      texto: `${turno.cliente || mail} cambió su turno${que} desde el link del mail:\n\nAntes: ${cuando}\nAhora: ${nuevoCuando}\n\nYa está cambiado en tu planilla${calendario.metodo === 'PATCH' ? ' y en tu Google Calendar' : ''}.`,
    },
  );
} else {
  throw new Error(`Acción desconocida: ${accion}`);
}

return [
  {
    json: {
      cambia: true,
      accion,
      respuesta,
      detalle,
      cuerpo: { valueInputOption: 'USER_ENTERED', data: cambios.length ? [...nuevas.map((n) => celda(hoja, 1, n.columna, n.titulo)), ...cambios] : [] },
      calendario,
      mails,
      ids: mails.filter((m) => m.clave).map((m) => m.clave).join(','),
    },
  },
];
