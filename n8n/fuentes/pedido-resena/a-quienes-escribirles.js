// @incluir planillas
// Los clientes que compraron hace «días después» (según la planilla de
// ventas) y tienen mail. A cada cliente se le pide la reseña una sola vez: la
// clave es su mail.
const config = $('Datos de la configuración').first().json;
const filas = $input.first().json.values ?? [];
const col = columnas(filas[0], {
  fecha: ['fecha', 'dia', 'fecha de venta', 'fecha de pago'],
  cliente: ['cliente', 'nombre', 'comprador', 'pagador'],
  mail: ['mail', 'email', 'e-mail', 'mail del cliente', 'correo'],
});
if (col.fecha === undefined) {
  throw new Error('vz: En tu planilla de ventas falta la columna «Fecha». Fijate en la planilla modelo qué columnas lleva.');
}
if (col.mail === undefined) {
  throw new Error('vz: Para pedir reseñas, tu planilla de ventas necesita una columna «Mail» con el mail de cada cliente.');
}

const dias = Math.max(1, Number(config.diasDespues) || 3);
const dia = hoyISO(-dias);
const link = texto(config.link);
const completar = (t, cliente) =>
  String(t ?? '')
    .replace(/\{cliente\}/g, cliente)
    .replace(/\{link\}/g, link)
    .replace(/\{empresa\}/g, config.empresa ?? '')
    // Si no hay link, que no quede un hueco grande.
    .replace(/\n{3,}/g, '\n\n')
    .trim();

let ventas = 0;
let sinMail = 0;
const vistos = new Set();
const candidatos = [];
for (const fila of filas.slice(1)) {
  const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
  if (fechaISO(celda('fecha')) !== dia) continue;
  ventas++;
  const mail = texto(celda('mail')).toLowerCase();
  if (!mailValido(mail)) {
    sinMail++;
    continue;
  }
  if (vistos.has(mail)) continue;
  vistos.add(mail);
  const nombre = texto(celda('cliente'));
  const saludo = /^(consumidor final|cliente de mercado pago)?$/i.test(nombre) ? 'cliente' : nombre.split(/\s+/)[0];
  candidatos.push({
    clave: clave('resena', mail),
    para: mail,
    nombre: nombre || mail,
    asunto: completar(config.asunto, saludo),
    texto: completar(config.texto, saludo),
  });
}

return [{ json: { dia, ventas, sinMail, candidatos, ids: candidatos.map((c) => c.clave).join(',') } }];
