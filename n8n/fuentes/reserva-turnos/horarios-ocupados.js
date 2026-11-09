// @incluir planillas
// @incluir turnos
// Los horarios ocupados entre «desde» y «hasta» (los manda la web): los turnos
// de la planilla que no están cancelados y los eventos de tu Google Calendar
// que te marcan como ocupado. Cada uno es { inicio, fin } en milisegundos; los
// horarios libres los calcula la web con tu horario de atención.
const config = $('Datos de la configuración').first().json;
const pedido = $('Pedido de reserva').first().json.body ?? {};
const desde = Date.parse(pedido.desde);
const hasta = Date.parse(pedido.hasta);
if (!Number.isFinite(desde) || !Number.isFinite(hasta)) throw new Error('El pedido no dice «desde» y «hasta».');
const duracion = (Number(config.duracion) || 30) * 60000;

const filas = $('Leer los turnos').first().json.values ?? [];
const col = columnas(filas[0], ALIAS_TURNOS);
if (filas.length > 1 && col.fecha === undefined) {
  throw new Error('vz: En tu planilla de turnos falta la columna «Fecha». Fijate en la planilla modelo qué columnas lleva.');
}

const ocupados = [];
const sumar = (inicio, fin) => {
  if (Number.isFinite(inicio) && Number.isFinite(fin) && fin > desde && inicio < hasta) ocupados.push({ inicio, fin });
};

for (const fila of filas.slice(1)) {
  const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
  const fecha = fechaISO(celda('fecha'));
  // Los cancelados y la lista de espera no ocupan.
  if (!fecha || !esTurno(celda('estado'))) continue;
  // La hora puede venir en su columna o junto con la fecha. Sin hora no se sabe qué horario ocupa.
  const hora = horaDe(col.hora === undefined ? celda('fecha') : celda('hora'));
  if (!hora) continue;
  const inicio = enArgentinaMs(fecha, hora);
  sumar(inicio, inicio + duracion);
}

// Los eventos que se muestran como «disponible» (por ejemplo, los de todo el día, si no los cambiaste) no ocupan.
const momento = (cuando) => (cuando?.dateTime ? Date.parse(cuando.dateTime) : cuando?.date ? enArgentinaMs(cuando.date, '00:00') : NaN);
for (const evento of $input.first().json.items ?? []) {
  if (evento.status === 'cancelled' || evento.transparency === 'transparent') continue;
  sumar(momento(evento.start), momento(evento.end));
}

ocupados.sort((a, b) => a.inicio - b.inicio);
const ACCIONES = ['horarios', 'reservar', 'ver', 'confirmar', 'cancelar', 'cambiar', 'espera'];
return [{ json: { accion: ACCIONES.includes(pedido.accion) ? pedido.accion : 'horarios', ocupados } }];
