// @incluir planillas
// @incluir turnos
// La lista de espera: alguien que no encontró horario el día que quería deja
// sus datos en la página de reservas. Va como una fila más de la planilla de
// turnos, con «Lista de espera» en «Estado» y sin hora (así la empresa ve
// quién espera y nada la cuenta como turno). Si se cancela un turno de ese día
// desde el link del mail, le avisamos (ver buscar-turno.js). Si ya estaba
// anotado ese día, no se repite.
const pedido = $('Pedido de reserva').first().json.body ?? {};
const e = pedido.espera ?? {};
const una = (v, max) => texto(v).replace(/\s+/g, ' ').slice(0, max);
const espera = {
  fecha: texto(e.fecha),
  nombre: una(e.nombre, 120),
  mail: texto(e.mail).toLowerCase(),
  telefono: una(e.telefono, 40),
  servicio: una(e.servicio, 120),
};
if (!/^\d{4}-\d{2}-\d{2}$/.test(espera.fecha) || !espera.nombre || !mailValido(espera.mail)) {
  throw new Error('El pedido de lista de espera no trae el día, el nombre y el mail.');
}

const values = $('Leer los turnos').first().json.values ?? [];
const encabezados = (values[0] ?? []).map(texto);
const col = columnas(encabezados, ALIAS_TURNOS);
const yaEsta = values.slice(1).some(
  (v) =>
    fechaISO(v[col.fecha]) === espera.fecha &&
    texto(v[col.mail]).toLowerCase() === espera.mail &&
    ESPERA.test(normalizar(v[col.estado])),
);

const sinFormula = (v) => (typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : v);
const vacia = encabezados.every((x) => !x);
const titulos = vacia || encabezados.filter((x) => claveTurno(x)).length < 2 ? MODELO_TURNOS : encabezados;
const valores = {
  fecha: espera.fecha,
  hora: '',
  cliente: espera.nombre,
  mail: espera.mail,
  telefono: espera.telefono ? `'${espera.telefono}` : '',
  servicio: espera.servicio,
  estado: 'Lista de espera',
  comentario: 'Avisarle si se libera un turno ese día',
};
const fila = titulos.map((t) => sinFormula(valores[claveTurno(t)] ?? ''));

return [
  {
    json: {
      yaEsta,
      espera,
      hoja: $('Elegir la pestaña').first().json.hoja,
      cuerpo: { values: vacia ? [MODELO_TURNOS, fila] : [fila] },
      detalle: `${espera.nombre} se anotó en la lista de espera para el ${fechaLinda(espera.fecha)}${espera.servicio ? ` (${espera.servicio})` : ''}. Si se cancela un turno de ese día desde el link del mail, le avisamos.`,
    },
  },
];
