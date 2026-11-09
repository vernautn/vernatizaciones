// @incluir planillas
// @incluir turnos
// Los clientes a los que les toca volver: por cada cliente (su mail) y
// servicio, el último turno que ya pasó; si pasaron los días de ese servicio
// (o la cantidad que vale para todos) y no tiene otro turno reservado para el
// mismo servicio, le escribimos para que reserve el próximo, con el link de la
// página de reservas (si la empresa la tiene). Solo si le tocó en el último
// mes (así, al activarla, no les llega a los que dejaron de venir hace años) y
// una sola vez por turno: la clave es el mail, el servicio y la fecha del último.
const config = $('Datos de la configuración').first().json;
const filas = $('Leer los turnos').first().json.values ?? [];
const col = columnas(filas[0], ALIAS_TURNOS);
for (const [c, nombre] of [['fecha', '«Fecha»'], ['mail', '«Mail»']]) {
  if (col[c] === undefined) {
    throw new Error(`vz: En tu planilla de turnos falta la columna ${nombre}. Fijate en la planilla modelo qué columnas lleva.`);
  }
}
const VENTANA = 30;

// «Limpieza dental: 180», «Corte = 30» o solo «90» (para todos los servicios).
let paraTodos = 0;
const cadaCuanto = new Map();
for (const linea of String(config.servicios ?? '').split('\n')) {
  const t = linea.trim();
  if (!t) continue;
  const m = t.match(/^(.*?)[\s:=–-]*(\d{1,4})\s*(dias|días|d)?\.?$/i);
  if (!m) continue;
  const dias = Number(m[2]);
  if (!dias) continue;
  const nombre = normalizar(m[1].replace(/[:=–-]+$/, ''));
  if (!nombre || /^(todos|todo|otros|cualquiera|\*)$/.test(nombre)) paraTodos = dias;
  else cadaCuanto.set(nombre, dias);
}
if (!paraTodos && cadaCuanto.size === 0) {
  throw new Error('vz: Falta decir cada cuántos días vuelve cada servicio (por ejemplo, «Limpieza dental: 180»).');
}
const diasDe = (servicio) => cadaCuanto.get(normalizar(servicio)) ?? paraTodos;

const hoy = hoyISO();
const reservas = String($('Pedir los links').first().json.reservas ?? '');

// Por cliente y servicio: el último turno que pasó y si tiene otro reservado.
const porCliente = new Map();
for (const fila of filas.slice(1)) {
  const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
  const estado = normalizar(celda('estado'));
  if (!esTurno(estado) || AUSENTE.test(estado)) continue;
  const fecha = fechaISO(celda('fecha'));
  const mail = texto(celda('mail')).toLowerCase();
  const servicio = texto(celda('servicio'));
  if (!fecha || !mailValido(mail) || !diasDe(servicio)) continue;
  const k = `${mail}|${normalizar(servicio)}`;
  const c = porCliente.get(k) ?? { mail, servicio, nombre: '', ultimo: '', proximo: false };
  if (fecha > hoy) c.proximo = true;
  else if (fecha > c.ultimo) {
    c.ultimo = fecha;
    c.nombre = texto(celda('cliente')) || c.nombre;
  }
  porCliente.set(k, c);
}

let conProximo = 0;
const candidatos = [];
for (const c of porCliente.values()) {
  if (!c.ultimo) continue;
  const dias = diasDe(c.servicio);
  const pasaron = diasEntre(c.ultimo, hoy);
  const atraso = pasaron - dias;
  if (atraso < 0 || atraso > VENTANA) continue;
  if (c.proximo) {
    conProximo++;
    continue;
  }
  const completar = (t) =>
    String(t ?? '')
      .replace(/\{cliente\}/g, c.nombre.split(/\s+/)[0] || 'cliente')
      .replace(/\{servicio\}/g, c.servicio || 'tu turno')
      .replace(/\{dias\}/g, String(pasaron))
      .replace(/\{ultimo\}/g, fechaTexto(c.ultimo))
      .replace(/\{empresa\}/g, config.empresa ?? '');
  candidatos.push({
    clave: clave('periodico', c.mail, c.servicio, c.ultimo),
    para: c.mail,
    nombre: c.nombre || c.mail,
    servicio: c.servicio,
    asunto: sinLink(completar(config.asunto)),
    texto: conLink(completar(config.texto), reservas, 'Elegí el día y la hora acá:'),
  });
}

return [{ json: { conProximo, conLink: Boolean(reservas), candidatos, ids: candidatos.map((c) => c.clave).join(',') } }];
