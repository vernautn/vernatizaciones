// @incluir planillas
// Los turnos de mañana que no están cancelados, con el recordatorio listo
// para cada cliente. La clave (fecha, hora y mail) evita recordar dos veces.
const config = $('Datos de la configuración').first().json;
const filas = $input.first().json.values ?? [];
const col = columnas(filas[0], {
  fecha: ['fecha', 'dia', 'fecha del turno'],
  hora: ['hora', 'horario', 'hora del turno'],
  cliente: ['cliente', 'nombre', 'paciente', 'nombre y apellido'],
  mail: ['mail', 'email', 'e-mail', 'correo', 'mail del cliente'],
  servicio: ['servicio', 'detalle', 'motivo', 'tratamiento', 'que'],
  estado: ['estado', 'confirmado'],
});
for (const [c, nombre] of [['fecha', '«Fecha»'], ['mail', '«Mail»']]) {
  if (col[c] === undefined) {
    throw new Error(`vz: En tu planilla de turnos falta la columna ${nombre}. Fijate en la planilla modelo qué columnas lleva.`);
  }
}

const manana = hoyISO(1);
const CANCELADO = /cancel|suspend|no viene|anulad/;
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const fechaLinda = `${DIAS[new Date(`${manana}T12:00:00Z`).getUTCDay()]} ${fechaTexto(manana).slice(0, 5)}`;

/** HH:MM de una celda: fracción del día (Sheets) o texto («10:30», «10.30», «10 hs»). */
function horaDe(v) {
  if (typeof v === 'number') {
    const minutos = Math.round((v - Math.floor(v)) * 24 * 60);
    if (minutos === 0 && v >= 1) return '';
    return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
  }
  const m = texto(v).match(/(\d{1,2})(?:[:.](\d{2}))?/);
  return m ? `${m[1].padStart(2, '0')}:${m[2] ?? '00'}` : '';
}
const completar = (t, datos) =>
  String(t ?? '')
    .replace(/\{cliente\}/g, datos.cliente)
    .replace(/\{fecha\}/g, fechaLinda)
    .replace(/\{hora\}/g, datos.hora || 'la hora acordada')
    .replace(/\{servicio\}/g, datos.servicio || 'tu turno')
    .replace(/\{empresa\}/g, config.empresa ?? '');

let turnos = 0;
let cancelados = 0;
const sinMail = [];
const candidatos = [];
for (const fila of filas.slice(1)) {
  const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
  if (fechaISO(celda('fecha')) !== manana) continue;
  turnos++;
  if (CANCELADO.test(normalizar(celda('estado')))) {
    cancelados++;
    continue;
  }
  // La hora puede venir en su columna o junto con la fecha.
  const hora = horaDe(col.hora === undefined ? celda('fecha') : celda('hora'));
  const nombre = texto(celda('cliente'));
  const datos = { cliente: nombre.split(/\s+/)[0] || 'cliente', hora, servicio: texto(celda('servicio')) };
  const mail = texto(celda('mail'));
  if (!mailValido(mail)) {
    sinMail.push(nombre || 'un cliente');
    continue;
  }
  candidatos.push({
    clave: clave('turno', manana, hora, mail),
    para: mail,
    nombre: nombre || mail,
    hora,
    asunto: completar(config.asunto, datos),
    texto: completar(config.texto, datos),
  });
}
candidatos.sort((a, b) => a.hora.localeCompare(b.hora));

return [{ json: { manana, turnos, cancelados, sinMail, candidatos, ids: candidatos.map((c) => c.clave).join(',') } }];
