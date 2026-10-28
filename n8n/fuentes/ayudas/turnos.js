// --- Ayudas para la planilla de turnos (n8n/fuentes/ayudas/turnos.js; va después de «planillas») ---
// La usan «Recordatorio de turnos» y «Reserva de turnos» (la misma planilla).
const MODELO_TURNOS = ['Fecha', 'Hora', 'Cliente', 'Mail', 'Teléfono', 'Servicio', 'Estado', 'Comentario'];
const ALIAS_TURNOS = {
  fecha: ['fecha', 'dia', 'fecha del turno'],
  hora: ['hora', 'horario', 'hora del turno'],
  cliente: ['cliente', 'nombre', 'paciente', 'nombre y apellido'],
  mail: ['mail', 'email', 'e-mail', 'correo', 'mail del cliente'],
  telefono: ['telefono', 'tel', 'celular', 'whatsapp'],
  servicio: ['servicio', 'detalle', 'motivo', 'tratamiento', 'que'],
  estado: ['estado', 'confirmado'],
  comentario: ['comentario', 'comentarios', 'notas', 'nota', 'observaciones'],
};
/** Un turno con esto en «Estado» no cuenta (no se recuerda y su horario queda libre). */
const CANCELADO = /cancel|suspend|no viene|anulad/;
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** La clave de ALIAS_TURNOS que corresponde a un título de columna (o undefined). */
const claveTurno = (titulo) => Object.keys(ALIAS_TURNOS).find((c) => ALIAS_TURNOS[c].includes(normalizar(titulo)));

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

/** «jueves 30/10». */
const fechaLinda = (iso) => `${DIAS[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${fechaTexto(iso).slice(0, 5)}`;

/** El momento (en milisegundos) de una fecha y una hora de Argentina (UTC−3 todo el año). */
const enArgentinaMs = (fecha, hora) => Date.parse(`${fecha}T${hora}:00-03:00`);
// --- Fin de las ayudas de turnos ---
