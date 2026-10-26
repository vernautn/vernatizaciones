// @incluir planillas
// Los clientes que cumplen años hoy (en Argentina), con su saludo listo. Los
// nacidos un 29 de febrero se saludan el 28 cuando el año no es bisiesto. La
// clave (año + mail) evita saludar dos veces el mismo día.
const config = $('Datos de la configuración').first().json;
const filas = $input.first().json.values ?? [];
const col = columnas(filas[0], {
  nombre: ['nombre', 'cliente', 'nombre y apellido', 'apellido y nombre', 'nombre completo'],
  mail: ['mail', 'email', 'e-mail', 'correo', 'mail del cliente'],
  cumple: ['cumpleanos', 'cumple', 'fecha de nacimiento', 'nacimiento', 'fecha de cumpleanos'],
});
if (col.cumple === undefined) {
  throw new Error('vz: En tu planilla de clientes falta la columna «Cumpleaños». Fijate en la planilla modelo qué columnas lleva.');
}
if (col.mail === undefined) {
  throw new Error('vz: En tu planilla de clientes falta la columna «Mail». Fijate en la planilla modelo qué columnas lleva.');
}

const hoy = hoyISO();
const [anio, mes, dia] = hoy.split('-');
const bisiesto = (Number(anio) % 4 === 0 && Number(anio) % 100 !== 0) || Number(anio) % 400 === 0;
const hoyMD = `${mes}-${dia}`;

/** MM-DD del cumpleaños: una fecha completa o solo día y mes («15/03»). */
function mesDia(v) {
  const iso = fechaISO(v);
  if (iso) return iso.slice(5);
  const m = texto(v).match(/^(\d{1,2})[/.-](\d{1,2})$/);
  return m ? `${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}
const cumpleHoy = (md) => md === hoyMD || (md === '02-29' && !bisiesto && hoyMD === '02-28');
const completar = (t, nombre) =>
  String(t ?? '')
    .replace(/\{nombre\}/g, nombre)
    .replace(/\{empresa\}/g, config.empresa ?? '');

let revisados = 0;
const sinMail = [];
const candidatos = [];
for (const fila of filas.slice(1)) {
  const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
  const md = mesDia(celda('cumple'));
  if (!md) continue;
  revisados++;
  if (!cumpleHoy(md)) continue;
  const nombre = texto(celda('nombre')).split(/\s+/)[0] || 'cliente';
  const mail = texto(celda('mail'));
  if (!mailValido(mail)) {
    sinMail.push(texto(celda('nombre')) || 'un cliente');
    continue;
  }
  candidatos.push({
    clave: clave('cumple', anio, mail),
    para: mail,
    nombre: texto(celda('nombre')) || nombre,
    asunto: completar(config.asunto, nombre),
    texto: completar(config.texto, nombre),
  });
}

return [{ json: { revisados, sinMail, candidatos, ids: candidatos.map((c) => c.clave).join(',') } }];
