// @incluir planillas
// @incluir grilla
// @incluir celdas
// El programa de puntos: cada cliente (su mail) suma un punto por cada «pesos
// por punto» que compró (todas las compras de la planilla de ventas, o solo
// las de desde que activaste el programa). En tu planilla de puntos quedan
// los ganados, el saldo y la última compra; los «Canjeados» los anotás vos
// cuando alguien usa sus puntos (no se tocan). Cuando un cliente llega a los
// puntos del premio (y cada vez que junta otros tantos), le avisamos una vez.
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const leidas = $('Leer las planillas').all().map((i) => i.json);
const leida = (papel) => leidas[pedidos.findIndex((p) => p.papel === papel)];
const ALIAS = {
  cliente: ['cliente', 'nombre', 'nombre y apellido'],
  mail: ['mail', 'email', 'e-mail', 'correo'],
  ganados: ['puntos ganados', 'ganados', 'puntos'],
  canjeados: ['canjeados', 'usados', 'canjes'],
  saldo: ['saldo', 'disponibles', 'puntos disponibles'],
  ultimaCompra: ['ultima compra'],
};
const pesosPorPunto = Math.max(1, Number(config.pesosPorPunto) || 1000);
const puntosPremio = Math.max(1, Math.round(Number(config.puntosPremio) || 100));
// Desde cuándo cuentan las compras: todas, o desde la activación (fecha de Argentina).
const desde =
  config.desdeCuando === 'activacion' && Number(config.desde) > 0
    ? new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date(Number(config.desde) * 1000))
    : '';

// --- Las ventas ---
const hojaVentas = hojaDeGrilla(leida('ventas'), config.ventasGid, [/venta/]);
const filasVentas = hojaVentas ? filasDeGrilla(hojaVentas) : [];
const cv = columnas(filasVentas[0] ?? [], {
  fecha: ['fecha', 'dia', 'fecha de venta', 'fecha de pago'],
  cliente: ['cliente', 'nombre', 'comprador', 'pagador'],
  mail: ['mail', 'email', 'e-mail', 'mail del cliente', 'correo'],
  monto: ['monto', 'importe', 'total', 'precio'],
});
for (const [c, nombre] of [['fecha', '«Fecha»'], ['mail', '«Mail»'], ['monto', '«Monto»']]) {
  if (filasVentas.length > 1 && cv[c] === undefined) {
    throw new Error(`vz: Para el programa de puntos, tu planilla de ventas necesita la columna ${nombre}.`);
  }
}
const hoy = hoyISO();
const compras = new Map();
for (const f of filasVentas.slice(1)) {
  const fecha = fechaISO(f[cv.fecha]);
  const mail = texto(f[cv.mail] ?? '').toLowerCase();
  const monto = numero(f[cv.monto]) ?? 0;
  if (!fecha || fecha > hoy || (desde && fecha < desde) || !mailValido(mail) || monto <= 0) continue;
  const c = compras.get(mail) ?? { mail, nombre: '', total: 0, ultima: '' };
  const nombre = texto(f[cv.cliente] ?? '');
  if (nombre && !/^(consumidor final|cliente de mercado pago)$/i.test(nombre)) c.nombre = nombre;
  c.total += monto;
  if (fecha > c.ultima) c.ultima = fecha;
  compras.set(mail, c);
}

// --- La planilla de puntos ---
const hojaPuntos = hojaDeGrilla(leida('puntos'), config.gid, [/punto/, /fidel/]);
if (!hojaPuntos) throw new Error('vz: La planilla de puntos no tiene ninguna pestaña.');
const hoja = rangoHoja(hojaPuntos.properties?.title ?? 'Hoja 1');
const filas = filasDeGrilla(hojaPuntos);
const { col, nuevas } = ubicarColumnas(filas[0] ?? [], ALIAS, {
  agregables: [['cliente', 'Cliente'], ['mail', 'Mail'], ['ganados', 'Puntos ganados'], ['canjeados', 'Canjeados'], ['saldo', 'Saldo'], ['ultimaCompra', 'Última compra']],
  planilla: 'puntos',
});
const cambios = [];
const anotar = (fila, campo, valor) => cambios.push(celda(hoja, fila, col[campo], valor));
const enLaPlanilla = new Map();
filas.slice(1).forEach((f, i) => {
  const mail = texto(f[col.mail] ?? '').toLowerCase();
  if (mailValido(mail) && !enLaPlanilla.has(mail)) {
    enLaPlanilla.set(mail, {
      fila: i + 2,
      cliente: texto(f[col.cliente] ?? ''),
      ganados: numero(f[col.ganados]),
      canjeados: numero(f[col.canjeados]) ?? 0,
      saldo: numero(f[col.saldo]),
      ultima: fechaISO(f[col.ultimaCompra]),
    });
  }
});

let proximaFila = Math.max(1, filas.length) + 1;
let actualizados = 0;
let nuevosClientes = 0;
const candidatos = [];
const completar = (t, v) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)).replace(/Hola\s+([:,])/g, 'Hola$1');
for (const c of [...compras.values()].sort((a, b) => a.mail.localeCompare(b.mail))) {
  const ganados = Math.floor(c.total / pesosPorPunto);
  const actual = enLaPlanilla.get(c.mail);
  const canjeados = actual?.canjeados ?? 0;
  const saldo = ganados - canjeados;
  if (actual) {
    let cambio = false;
    if (actual.ganados !== ganados) (anotar(actual.fila, 'ganados', ganados), (cambio = true));
    if (actual.saldo !== saldo) (anotar(actual.fila, 'saldo', saldo), (cambio = true));
    if (actual.ultima !== c.ultima) (anotar(actual.fila, 'ultimaCompra', c.ultima), (cambio = true));
    if (!actual.cliente && c.nombre) (anotar(actual.fila, 'cliente', seguro(c.nombre)), (cambio = true));
    if (cambio) actualizados++;
  } else {
    const fila = proximaFila++;
    anotar(fila, 'cliente', seguro(c.nombre));
    anotar(fila, 'mail', c.mail);
    anotar(fila, 'ganados', ganados);
    anotar(fila, 'canjeados', 0);
    anotar(fila, 'saldo', saldo);
    anotar(fila, 'ultimaCompra', c.ultima);
    nuevosClientes++;
  }
  // El aviso: cada vez que lo ganado llega a otro múltiplo del premio (y tiene saldo para usarlo).
  const nivel = Math.floor(ganados / puntosPremio);
  if (nivel >= 1 && saldo >= puntosPremio && texto(config.texto)) {
    const valores = {
      cliente: c.nombre.split(/\s+/)[0] || '',
      puntos: String(saldo),
      premio: texto(config.premio),
      empresa: config.empresa ?? '',
    };
    candidatos.push({
      clave: clave('puntos', c.mail, nivel),
      para: c.mail,
      nombre: c.nombre || c.mail,
      puntos: saldo,
      asunto: completar(config.asunto, valores),
      texto: completar(config.texto, valores),
    });
  }
}

return [
  {
    json: {
      hayQueAnotar: cambios.length > 0,
      cuerpo: { valueInputOption: 'USER_ENTERED', data: cambios.length ? [...nuevas.map((n) => celda(hoja, 1, n.columna, n.titulo)), ...cambios] : [] },
      clientes: compras.size,
      actualizados,
      nuevosClientes,
      candidatos,
      ids: candidatos.map((c) => c.clave).join(','),
    },
  },
];
