// @incluir planillas
// @incluir grilla
// Los clientes que llegaron recomendados y ya compraron. Quién recomendó a
// quién sale de la columna «Recomendado por»: en la planilla de ventas (la
// cargás al vender) o en la de contactos (el campo «¿Quién te recomendó?» del
// formulario de tu web). Una recomendación cuenta cuando esa persona compra
// (el mismo día o después). Se avisa solo lo de los últimos 30 días (al
// activarla no llega toda la historia) y cada recomendación una sola vez.
const DIAS = 30;
const ANONIMO = /^(|consumidor final|cliente de mercado pago|cliente|varios|mostrador)$/;
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const respuestas = $input.all().map((i) => i.json);
const leida = (papel) => {
  const i = pedidos.findIndex((p) => p.papel === papel);
  return i < 0 ? null : respuestas[i];
};

const FECHA = ['fecha', 'fecha y hora', 'dia', 'cuando', 'fecha de venta', 'fecha de pago'];
const MAIL = ['mail', 'email', 'e-mail', 'correo', 'mail del cliente'];
const RECOMENDADO = ['recomendado por', 'quien lo recomendo', 'quien te recomendo', 'referido por', 'recomendacion', 'referencia'];

const hojaVentas = hojaDeGrilla(leida('ventas'), config.gidVentas, [/venta/, /ingreso/, /cobro/]);
if (!hojaVentas) throw new Error('vz: La planilla de ventas no tiene ninguna pestaña.');
const ventas = filasDeGrilla(hojaVentas);
const colV = columnas(ventas[0], {
  fecha: FECHA,
  cliente: ['cliente', 'nombre', 'comprador', 'pagador'],
  mail: MAIL,
  monto: ['monto', 'importe', 'total', 'precio'],
  recomendado: RECOMENDADO,
});
for (const [c, nombre] of [['fecha', '«Fecha»'], ['cliente', '«Cliente»']]) {
  if (colV[c] === undefined) {
    throw new Error(`vz: En tu planilla de ventas falta la columna ${nombre}. Fijate en la planilla modelo qué columnas lleva.`);
  }
}
let contactos = [];
let colC = {};
if (leida('contactos')) {
  const hoja = hojaDeGrilla(leida('contactos'), config.gidContactos, [/cliente/, /contacto/, /consulta/]);
  if (!hoja) throw new Error('vz: La planilla de contactos no tiene ninguna pestaña.');
  contactos = filasDeGrilla(hoja);
  colC = columnas(contactos[0], { fecha: FECHA, nombre: ['nombre', 'nombre y apellido', 'cliente', 'contacto'], mail: MAIL, recomendado: RECOMENDADO });
}
if (colV.recomendado === undefined && colC.recomendado === undefined) {
  throw new Error(
    'vz: Para saber quién recomendó a quién, agregá la columna «Recomendado por» a tu planilla de ventas (o a la de contactos del formulario).',
  );
}

const hoy = hoyISO();
const desdeAviso = sumarDias(hoy, -DIAS);
const celda = (fila, col, c) => (col[c] === undefined ? '' : fila[col[c]]);
/** Una persona: su id es el mail (si tiene) o el nombre sin mayúsculas ni tildes. */
const persona = (nombre, mail) => {
  const m = texto(mail).toLowerCase();
  return { nombre: texto(nombre), mail: mailValido(m) ? m : '', id: mailValido(m) ? m : normalizar(nombre) };
};

// Las ventas y la gente que conocemos (para encontrar el mail de quien recomendó).
const compras = [];
const gente = [];
for (const f of ventas.slice(1)) {
  const fecha = fechaISO(celda(f, colV, 'fecha'));
  const p = persona(celda(f, colV, 'cliente'), celda(f, colV, 'mail'));
  if (!fecha || fecha > hoy || !p.id || (ANONIMO.test(normalizar(p.nombre)) && !p.mail)) continue;
  compras.push({ ...p, fecha, monto: numero(celda(f, colV, 'monto')) ?? 0, recomendado: texto(celda(f, colV, 'recomendado')) });
  gente.push(p);
}
const consultas = [];
for (const f of contactos.slice(1)) {
  const fecha = fechaISO(celda(f, colC, 'fecha'));
  const p = persona(celda(f, colC, 'nombre'), celda(f, colC, 'mail'));
  if (!fecha || !p.id) continue;
  consultas.push({ ...p, fecha, recomendado: texto(celda(f, colC, 'recomendado')) });
  gente.push(p);
}

// Cada persona recomendada, con la primera recomendación que tenga (consulta o venta).
const recomendaciones = new Map();
for (const r of [...consultas, ...compras]) {
  if (!r.recomendado || normalizar(r.recomendado) === normalizar(r.nombre) || r.recomendado.toLowerCase() === r.mail) continue;
  const antes = recomendaciones.get(r.id);
  if (!antes || r.fecha < antes.fecha) recomendaciones.set(r.id, r);
}

/** Quién recomendó: por su mail, o por su nombre si una sola persona se llama así. */
function quienRecomendo(textoRecomendado) {
  const t = textoRecomendado.toLowerCase().trim();
  if (mailValido(t)) {
    const conocido = gente.find((g) => g.mail === t);
    return { nombre: conocido?.nombre || t, mail: t, id: t };
  }
  const clave = normalizar(textoRecomendado);
  const mails = [...new Set(gente.filter((g) => normalizar(g.nombre) === clave && g.mail).map((g) => g.mail))];
  return { nombre: texto(textoRecomendado), mail: mails.length === 1 ? mails[0] : '', id: mails.length === 1 ? mails[0] : clave };
}

const convertidos = [];
for (const [id, r] of recomendaciones) {
  // Sus compras desde que lo recomendaron: por mail o, en las ventas sin mail, por el nombre.
  const suyas = compras
    .filter((c) => (c.id === id || (!c.mail && r.nombre && normalizar(c.nombre) === normalizar(r.nombre))) && c.fecha >= r.fecha)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const primera = suyas[0];
  if (!primera) continue;
  const referidor = quienRecomendo(r.recomendado);
  if (referidor.id === id) continue;
  const total = suyas.reduce((s, c) => s + c.monto, 0);
  convertidos.push({
    referido: { nombre: r.nombre || primera.nombre || r.mail, mail: r.mail || primera.mail, id },
    referidor,
    recomendadoEl: r.fecha,
    compro: primera.fecha,
    total,
  });
}

// Lo nuevo para avisar (de los últimos 30 días) y el ranking de los últimos 12 meses.
const nuevos = convertidos
  .filter((c) => c.compro >= desdeAviso)
  .sort((a, b) => a.compro.localeCompare(b.compro))
  .slice(0, 50)
  .map((c) => ({
    ...c,
    clave: clave('referido', c.referidor.id, c.referido.id),
    claveGracias: c.referidor.mail ? clave('gracias', c.referidor.mail, c.referido.id) : '',
  }));
const ranking = new Map();
for (const c of convertidos.filter((x) => x.compro >= sumarDias(hoy, -365))) {
  const r = ranking.get(c.referidor.id) ?? { nombre: c.referidor.nombre, clientes: 0, total: 0 };
  r.clientes++;
  r.total += c.total;
  ranking.set(c.referidor.id, r);
}
const escribir = config.escribirAlReferidor === 'si';
return [
  {
    json: {
      nuevos,
      ranking: [...ranking.values()].sort((a, b) => b.clientes - a.clientes || b.total - a.total).slice(0, 10),
      ids: nuevos.flatMap((c) => [c.clave, ...(escribir && c.claveGracias ? [c.claveGracias] : [])]).join(','),
    },
  },
];
