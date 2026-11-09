// @incluir planillas
// @incluir turnos
// Una reserva: si el horario sigue libre (entre que el cliente lo vio y que
// confirmó, otro lo pudo haber tomado) y, si lo está, todo lo que hace falta
// para anotarlo: la fila de la planilla, el evento del calendario y la
// confirmación para el cliente. La web ya revisó los datos y que el horario
// esté dentro de tu horario de atención.
const config = $('Datos de la configuración').first().json;
const t = $('Pedido de reserva').first().json.body?.turno ?? {};
const una = (v, max) => texto(v).replace(/\s+/g, ' ').slice(0, max);
const turno = {
  fecha: texto(t.fecha),
  hora: texto(t.hora),
  servicio: una(t.servicio, 120),
  nombre: una(t.nombre, 120),
  mail: texto(t.mail),
  telefono: una(t.telefono, 40),
  comentario: una(t.comentario, 500),
};
if (!/^\d{4}-\d{2}-\d{2}$/.test(turno.fecha) || !/^\d{2}:\d{2}$/.test(turno.hora) || !turno.nombre || !mailValido(turno.mail)) {
  throw new Error('El pedido de reserva no trae fecha, hora, nombre y mail.');
}

const inicio = enArgentinaMs(turno.fecha, turno.hora);
const fin = inicio + (Number(config.duracion) || 30) * 60000;
if ($input.first().json.ocupados.some((o) => o.inicio < fin && inicio < o.fin)) return [{ json: { libre: false } }];

/**
 * Se carga «como si lo escribiera el usuario» (así la fecha y la hora quedan
 * como fecha y hora): un texto que empiece con =, +, - o @ se tomaría como
 * fórmula, y el apóstrofo adelante lo deja como texto.
 */
const sinFormula = (v) => (typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : v);

// La fila, siguiendo los títulos de la planilla. Si está vacía, primero los títulos del modelo.
const encabezados = ($('Leer los turnos').first().json.values?.[0] ?? []).map(texto);
const vacia = encabezados.every((e) => !e);
const titulos = vacia || encabezados.filter((e) => claveTurno(e)).length < 2 ? MODELO_TURNOS : encabezados;
const valores = {
  fecha: turno.fecha,
  hora: turno.hora,
  cliente: turno.nombre,
  mail: turno.mail,
  // Con apóstrofo, para que el teléfono quede como texto y no como número.
  telefono: turno.telefono ? `'${turno.telefono}` : '',
  servicio: turno.servicio,
  estado: 'Reservado',
  comentario: turno.comentario,
};
const fila = titulos.map((titulo) => sinFormula(valores[claveTurno(titulo)] ?? ''));

const conZona = (ms) => `${new Date(ms - 3 * 3600000).toISOString().slice(0, 19)}-03:00`;
const evento = {
  summary: `${turno.servicio || 'Turno'}: ${turno.nombre}`,
  description: [
    'Reservado desde tu página de reservas.',
    `Cliente: ${turno.nombre}`,
    `Mail: ${turno.mail}`,
    turno.telefono && `Teléfono: ${turno.telefono}`,
    turno.comentario && `Comentario: ${turno.comentario}`,
  ]
    .filter(Boolean)
    .join('\n'),
  start: { dateTime: conZona(inicio), timeZone: ZONA },
  end: { dateTime: conZona(fin), timeZone: ZONA },
  // Para encontrarlo si el cliente cambia o cancela el turno desde su link.
  extendedProperties: { private: { vzMail: turno.mail.toLowerCase() } },
};

const fecha = fechaLinda(turno.fecha);
// El link para confirmar, cambiar o cancelar el turno (lo firma la web).
const link = texto($('Pedido de reserva').first().json.body?.link);
const completar = (plantilla) =>
  String(plantilla ?? '')
    .replace(/\{cliente\}/g, turno.nombre.split(' ')[0])
    .replace(/\{fecha\}/g, fecha)
    .replace(/\{hora\}/g, turno.hora)
    .replace(/\{servicio\}/g, turno.servicio || 'tu turno')
    .replace(/\{empresa\}/g, config.empresa ?? '');

return [
  {
    json: {
      libre: true,
      turno,
      fecha,
      hoja: $('Elegir la pestaña').first().json.hoja,
      cuerpo: { values: vacia ? [MODELO_TURNOS, fila] : [fila] },
      evento,
      confirmacion: {
        para: turno.mail,
        asunto: sinLink(completar(config.asunto)),
        texto: conLink(completar(config.texto), link, 'Si necesitás cambiarlo o cancelarlo, hacelo desde acá:'),
      },
    },
  },
];
