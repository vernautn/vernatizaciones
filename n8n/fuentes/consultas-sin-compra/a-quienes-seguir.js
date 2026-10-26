// @incluir planillas
// @incluir grilla
// Las consultas que no terminaron en compra: personas que escribieron por el
// formulario (la planilla de contactos) hace «días» o más y que desde ese día
// no aparecen en la planilla de ventas (se buscan por mail). Solo las que
// pasaron el límite en las últimas dos semanas: así, al activarla, no llega
// toda la historia. Cada consulta se avisa una sola vez (la clave lleva el
// mail y la fecha de la última consulta de esa persona).
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const respuestas = $input.all().map((i) => i.json);
const leida = (papel) => respuestas[pedidos.findIndex((p) => p.papel === papel)];

const hojaContactos = hojaDeGrilla(leida('contactos'), config.gidContactos, [/cliente/, /contacto/, /consulta/]);
const hojaVentas = hojaDeGrilla(leida('ventas'), config.gidVentas, [/venta/]);
if (!hojaContactos) throw new Error('vz: La planilla de contactos no tiene ninguna pestaña.');
if (!hojaVentas) throw new Error('vz: La planilla de ventas no tiene ninguna pestaña.');
const contactos = filasDeGrilla(hojaContactos);
const ventas = filasDeGrilla(hojaVentas);

const MAIL = ['email', 'mail', 'e-mail', 'correo', 'mail del cliente'];
const FECHA = ['fecha', 'fecha y hora', 'dia', 'cuando', 'fecha de venta', 'fecha de pago'];
const colC = columnas(contactos[0], {
  fecha: FECHA,
  nombre: ['nombre', 'nombre y apellido', 'cliente', 'contacto'],
  mail: MAIL,
  telefono: ['telefono', 'tel', 'celular', 'whatsapp'],
  mensaje: ['mensaje', 'consulta', 'comentario', 'comentarios'],
});
const colV = columnas(ventas[0], { fecha: FECHA, mail: MAIL });
for (const [col, c, nombre, planilla] of [
  [colC, 'fecha', '«Fecha»', 'contactos'],
  [colC, 'mail', '«Email»', 'contactos'],
  [colV, 'fecha', '«Fecha»', 'ventas'],
  [colV, 'mail', '«Mail» (con ella sabemos quién compró)', 'ventas'],
]) {
  if (col[c] === undefined) {
    throw new Error(`vz: En tu planilla de ${planilla} falta la columna ${nombre}. Fijate en la planilla modelo qué columnas lleva.`);
  }
}

const dias = Math.max(1, Number(config.dias) || 7);
const hoy = hoyISO();
const celda = (fila, col, c) => (col[c] === undefined ? '' : fila[col[c]]);

// La última consulta de cada persona (por mail).
const consultas = new Map();
for (const fila of contactos.slice(1)) {
  const mail = texto(celda(fila, colC, 'mail')).toLowerCase();
  const fecha = fechaISO(celda(fila, colC, 'fecha'));
  if (!mailValido(mail) || !fecha || fecha > hoy) continue;
  const previa = consultas.get(mail);
  if (previa && fecha < previa.fecha) continue;
  consultas.set(mail, {
    mail,
    fecha,
    nombre: texto(celda(fila, colC, 'nombre')) || previa?.nombre || '',
    telefono: texto(celda(fila, colC, 'telefono')) || previa?.telefono || '',
    mensaje: texto(celda(fila, colC, 'mensaje')).replace(/\s+/g, ' '),
  });
}

// La última compra de cada mail.
const compras = new Map();
for (const fila of ventas.slice(1)) {
  const mail = texto(celda(fila, colV, 'mail')).toLowerCase();
  const fecha = fechaISO(celda(fila, colV, 'fecha'));
  if (mailValido(mail) && fecha && !(compras.get(mail) >= fecha)) compras.set(mail, fecha);
}

const candidatos = [...consultas.values()]
  // Si compró el mismo día de la consulta (o después), ya está.
  .filter((c) => !(compras.get(c.mail) >= c.fecha))
  .map((c) => ({ ...c, dias: diasEntre(c.fecha, hoy) }))
  .filter((c) => c.dias >= dias && c.dias < dias + 14)
  .sort((a, b) => a.fecha.localeCompare(b.fecha))
  .slice(0, 200)
  .map((c) => ({ ...c, clave: clave('sincompra', c.mail, c.fecha) }));

return [{ json: { dias, contactos: consultas.size, candidatos, ids: candidatos.map((c) => c.clave).join(',') } }];
