// @incluir planillas
// @incluir turnos
// Los turnos de mañana que no están cancelados, con el recordatorio listo
// para cada cliente. La clave (fecha, hora y mail) evita recordar dos veces.
const config = $('Datos de la configuración').first().json;
const filas = $input.first().json.values ?? [];
const col = columnas(filas[0], ALIAS_TURNOS);
for (const [c, nombre] of [['fecha', '«Fecha»'], ['mail', '«Mail»']]) {
  if (col[c] === undefined) {
    throw new Error(`vz: En tu planilla de turnos falta la columna ${nombre}. Fijate en la planilla modelo qué columnas lleva.`);
  }
}

const manana = hoyISO(1);
const completar = (t, datos) =>
  String(t ?? '')
    .replace(/\{cliente\}/g, datos.cliente)
    .replace(/\{fecha\}/g, fechaLinda(manana))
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
