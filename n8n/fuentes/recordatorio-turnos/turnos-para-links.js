// @incluir planillas
// @incluir turnos
// Los turnos de mañana que van a recibir el recordatorio: la web devuelve el
// link de cada uno (para confirmar, cambiar o cancelar), si la empresa tiene
// «Reserva de turnos» con la misma planilla.
const filas = $input.first().json.values ?? [];
const col = columnas(filas[0], ALIAS_TURNOS);
const manana = hoyISO(1);
const turnos = [];
if (col.fecha !== undefined && col.mail !== undefined) {
  for (const fila of filas.slice(1)) {
    const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
    if (fechaISO(celda('fecha')) !== manana || !esTurno(celda('estado'))) continue;
    const hora = horaDe(col.hora === undefined ? celda('fecha') : celda('hora'));
    const mail = texto(celda('mail')).toLowerCase();
    if (hora && mailValido(mail)) turnos.push({ fecha: manana, hora, mail });
  }
}
return [{ json: { turnos: turnos.slice(0, 500) } }];
