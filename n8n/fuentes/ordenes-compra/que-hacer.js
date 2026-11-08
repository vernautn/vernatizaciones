// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir presupuestos
// @incluir estados
// Qué hacer en esta vuelta con las órdenes de compra:
// - Una vez por día, desde la hora elegida: borradores por proveedor (en
//   «Revisar») con lo que hay que reponer. Hace falta reponer si el stock
//   llegó al mínimo o si, al ritmo de las ventas de las últimas 8 semanas, se
//   termina antes de lo que tarda en llegar. La cantidad cubre los días
//   elegidos (y respeta «Pedir de a»). Lo que ya está en una orden abierta no
//   se vuelve a pedir. Nunca sale nada al proveedor sin que pongas «Enviar».
// - «Enviar»: mail al proveedor; pasa a «Enviada» (con la fecha en que
//   debería llegar) recién cuando el mail salió.
// - «Enviada» que pasó la fecha de llegada sin «Recibida»: aviso para vos.
const DIAS_HISTORIA = 56;
const MAX_MAILS = 20;
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const respuestas = $input.all().map((i) => i.json);
const leida = (papel) => {
  const i = pedidos.findIndex((p) => p.papel === papel);
  return i < 0 ? null : respuestas[i];
};
const { hoy, hora } = ahoraEnArgentina();
const entero = (v, defecto, min, max) => Math.min(max, Math.max(min, Math.round(Number(v) || defecto)));
const diasEntrega = entero(config.diasEntrega, 7, 1, 120);
const diasCobertura = entero(config.diasCobertura, 14, 1, 180);
const empresa = config.empresa ?? '';
const cant = (n) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });

// --- El stock ---
const hojaStock = hojaDeGrilla(leida('stock'), config.gidStock, [/stock/, /inventario/, /producto/]);
if (!hojaStock) throw new Error('vz: La planilla de stock no tiene ninguna pestaña.');
const filasStock = filasDeGrilla(hojaStock);
const colS = columnas(filasStock[0] ?? [], {
  producto: ['producto', 'articulo', 'descripcion', 'nombre', 'item'],
  stock: ['stock', 'stock actual', 'cantidad', 'existencia', 'disponible', 'unidades'],
  minimo: ['minimo', 'stock minimo', 'punto de pedido', 'reponer con', 'alerta'],
  proveedor: ['proveedor', 'proveedores', 'distribuidor'],
  mailProveedor: ['mail del proveedor', 'mail proveedor', 'email del proveedor', 'correo del proveedor'],
  costo: ['costo', 'costo unitario', 'precio de costo', 'precio de compra'],
  lote: ['pedir de a', 'multiplo', 'lote', 'unidades por caja', 'bulto'],
});
const faltanStock = [['producto', '«Producto»'], ['stock', '«Stock»'], ['minimo', '«Mínimo»']].filter(([k]) => colS[k] === undefined);
if (faltanStock.length) {
  throw new Error(`vz: En tu planilla de stock falta ${enumerar(faltanStock.map(([, t]) => t))}. Fijate en la planilla modelo qué columnas lleva.`);
}
const celdaS = (f, k) => (colS[k] === undefined ? '' : f[colS[k]]);
const productos = filasStock
  .slice(1)
  .map((f) => ({
    producto: texto(celdaS(f, 'producto')),
    stock: numero(celdaS(f, 'stock')),
    minimo: numero(celdaS(f, 'minimo')),
    proveedor: texto(celdaS(f, 'proveedor')),
    mailProveedor: texto(celdaS(f, 'mailProveedor')).toLowerCase(),
    costo: numero(celdaS(f, 'costo')),
    lote: numero(celdaS(f, 'lote')),
  }))
  .filter((p) => p.producto && p.stock !== null)
  .map((p) => ({ ...p, clave: normalizar(p.producto) }));
const mailDe = (proveedor) =>
  productos.find((p) => normalizar(p.proveedor) === normalizar(proveedor) && mailValido(p.mailProveedor))?.mailProveedor ?? '';

// --- Cuánto se vende de cada producto (si hay planilla de ventas) ---
const vendido = new Map();
let diasHistoria = 0;
if (leida('ventas')) {
  const hojaVentas = hojaDeGrilla(leida('ventas'), config.gidVentas, [/venta/, /ingreso/]);
  const filas = hojaVentas ? filasDeGrilla(hojaVentas) : [];
  const colV = columnas(filas[0] ?? [], {
    fecha: ['fecha', 'dia', 'fecha de venta', 'fecha de pago'],
    producto: ['producto', 'productos', 'articulo', 'item', 'detalle', 'descripcion', 'concepto'],
    cantidad: ['cantidad', 'unidades', 'cant'],
  });
  if (colV.fecha === undefined || colV.producto === undefined) {
    throw new Error('vz: En tu planilla de ventas falta «Fecha» o qué se vendió («Producto» o «Detalle»): la usamos para calcular cuánto vendés.');
  }
  const desde = sumarDias(hoy, -DIAS_HISTORIA);
  let primera = hoy;
  for (const f of filas.slice(1)) {
    const fecha = fechaISO(f[colV.fecha]);
    if (!fecha || fecha < desde || fecha > hoy) continue;
    if (fecha < primera) primera = fecha;
    const n = colV.cantidad === undefined ? null : numero(f[colV.cantidad]);
    const lineas = n !== null ? [{ cantidad: n, producto: texto(f[colV.producto]) }] : leerDetalle(f[colV.producto]);
    for (const l of lineas) {
      const p = precioDe(l.producto, productos);
      if (p) vendido.set(p.clave, (vendido.get(p.clave) ?? 0) + l.cantidad);
    }
  }
  diasHistoria = Math.max(7, diasEntre(primera, hoy) + 1);
}
const porDia = (p) => (diasHistoria ? (vendido.get(p.clave) ?? 0) / diasHistoria : null);

// --- Las órdenes ---
const hojaOrdenes = hojaDeGrilla(leida('ordenes'), config.gidOrdenes, [/orden/, /compra/]);
if (!hojaOrdenes) throw new Error('vz: La planilla de órdenes de compra no tiene ninguna pestaña.');
const hoja = rangoHoja(hojaOrdenes.properties.title);
const filasO = filasDeGrilla(hojaOrdenes);
const { col, nuevas } = ubicarColumnas(filasO[0] ?? [], {
  numero: ['n°', 'nº', 'n', 'no', 'numero', 'nro', 'numero de orden'],
  fecha: ['fecha'],
  proveedor: ['proveedor'],
  mail: ['mail', 'email', 'mail del proveedor', 'correo'],
  detalle: ['detalle', 'productos', 'items', 'pedido'],
  total: ['total estimado', 'total', 'monto'],
  estado: ['estado'],
  enviada: ['enviada el', 'enviado el', 'fecha de envio'],
  llega: ['llega el', 'entrega esperada', 'fecha de entrega'],
  recibida: ['recibida el', 'recibido el'],
  comentario: ['comentario', 'comentarios', 'notas'],
}, {
  agregables: [
    ['numero', 'N°'], ['fecha', 'Fecha'], ['proveedor', 'Proveedor'], ['mail', 'Mail'], ['detalle', 'Detalle'],
    ['total', 'Total estimado'], ['estado', 'Estado'], ['enviada', 'Enviada el'], ['llega', 'Llega el'],
    ['recibida', 'Recibida el'], ['comentario', 'Comentario'],
  ],
  planilla: 'órdenes de compra',
});
const ESTADOS = {
  revisar: ['revisar', 'borrador', 'a revisar'],
  enviar: ['enviar', 'aprobada', 'aprobado'],
  enviada: ['enviada', 'enviado', 'pedida', 'pedido'],
  recibida: ['recibida', 'recibido', 'llego'],
  cancelada: ['cancelada', 'cancelado', 'anulada'],
};
const ordenes = filasO.slice(1).map((v, i) => ({
  fila: i + 2,
  numero: texto(v[col.numero]),
  proveedor: texto(v[col.proveedor]),
  mail: texto(v[col.mail]).toLowerCase(),
  detalle: texto(v[col.detalle]),
  estado: estadoDe(v[col.estado], ESTADOS),
  llega: fechaISO(v[col.llega]),
  recibida: fechaISO(v[col.recibida]),
  comentario: texto(v[col.comentario]),
}));
let ultimoN = Math.max(0, ...ordenes.map((o) => (/^\d+$/.test(o.numero) ? Number(o.numero) : 0)));
const usados = new Set(ordenes.map((o) => o.numero).filter(Boolean));
const siguienteN = () => {
  do ultimoN++;
  while (usados.has(String(ultimoN)));
  return String(ultimoN);
};

const cambios = [];
const anotar = (fila, campo, valor) => cambios.push(celda(hoja, fila, col[campo], valor));
const aRevisar = [];
const avisos = [];
const extras = [];
const enCamino = new Set();
const completar = (t, valores) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in valores ? valores[k] : m));
for (const o of ordenes) {
  if (['revisar', 'enviar', 'enviada'].includes(o.estado)) {
    for (const l of leerDetalle(o.detalle)) {
      const p = precioDe(l.producto, productos);
      enCamino.add(p ? p.clave : normalizar(l.producto));
    }
  }
  const n = o.numero || '';
  if (o.estado === 'enviar') {
    const mail = mailValido(o.mail) ? o.mail : mailDe(o.proveedor);
    const numeroOrden = n || siguienteN();
    if (!n) anotar(o.fila, 'numero', numeroOrden);
    if (!o.detalle) {
      anotar(o.fila, 'estado', 'Revisar');
      anotar(o.fila, 'comentario', 'No la mandamos: falta el detalle.');
      aRevisar.push(`N° ${numeroOrden}: falta el detalle`);
    } else if (!mailValido(mail)) {
      anotar(o.fila, 'estado', 'Revisar');
      anotar(o.fila, 'comentario', 'No la mandamos: falta el mail del proveedor (en la orden o en «Mail del proveedor» de la planilla de stock).');
      aRevisar.push(`N° ${numeroOrden} (${o.proveedor || 'sin proveedor'}): falta el mail del proveedor`);
    } else if (avisos.length < MAX_MAILS) {
      const valores = {
        proveedor: o.proveedor,
        numero: numeroOrden,
        detalle: leerDetalle(o.detalle).map((l) => `• ${cant(l.cantidad)} x ${l.producto}`).join('\n'),
        empresa,
      };
      let cuerpo = completar(config.texto, valores);
      if (!String(config.texto ?? '').includes('{detalle}')) cuerpo += `\n\n${valores.detalle}`;
      avisos.push({
        fila: o.fila,
        numero: numeroOrden,
        quien: `N° ${numeroOrden} (${o.proveedor || mail})`,
        estado: 'enviada',
        clave: clave('orden', numeroOrden, huellaTexto(`${mail}|${o.detalle}`)),
        para: mail,
        asunto: completar(config.asunto, valores),
        texto: cuerpo.replace(/Hola\s*:/, 'Hola:'),
        llega: o.llega && o.llega >= hoy ? o.llega : sumarDias(hoy, diasEntrega),
        mail,
      });
    }
  } else if (o.estado === 'enviada' && o.llega && o.llega < hoy && !o.recibida) {
    const atraso = diasEntre(o.llega, hoy);
    extras.push({
      clave: clave('atrasada', n || o.fila, o.llega),
      quien: 'vos',
      estado: 'atrasada',
      numero: n,
      para: config.destinatarios,
      asunto: `La orden de compra N° ${n} a ${o.proveedor || 'tu proveedor'} está atrasada`,
      texto: `Hola:\n\nLa orden N° ${n} a ${o.proveedor || 'tu proveedor'} tenía que llegar el ${fechaTexto(o.llega)} (hace ${plural(atraso, 'día', 'días')}) y todavía no está «Recibida».\n\n${o.detalle}\n\nSi ya llegó, poné «Recibida» en la planilla. Si no, conviene reclamarla.`,
    });
  }
}

// --- Los borradores del día ---
const borradores = [];
if (hora >= Number(config.hora ?? 8)) {
  const porProveedor = new Map();
  for (const p of productos) {
    if (enCamino.has(p.clave)) continue;
    const ritmo = porDia(p);
    const quedan = ritmo ? p.stock / ritmo : null;
    const alMinimo = p.minimo !== null && p.stock <= p.minimo;
    const seTermina = quedan !== null && quedan <= diasEntrega;
    if (!alMinimo && !seTermina) continue;
    const objetivo = Math.max((p.minimo ?? 0) * 2, ritmo ? Math.ceil(ritmo * (diasEntrega + diasCobertura)) : 0);
    let cantidad = Math.max(1, Math.ceil(objetivo - p.stock));
    if (p.lote && p.lote > 1) cantidad = Math.ceil(cantidad / p.lote) * p.lote;
    const motivo = [
      `quedan ${cant(p.stock)}${p.minimo !== null ? ` (mínimo ${cant(p.minimo)})` : ''}`,
      ritmo ? `vendés ~${cant(Math.round(ritmo * 7 * 10) / 10)} por semana, te alcanza para ~${plural(Math.max(0, Math.floor(quedan)), 'día', 'días')}` : '',
    ].filter(Boolean).join('; ');
    const k = normalizar(p.proveedor) || '';
    const g = porProveedor.get(k) ?? { proveedor: p.proveedor, mail: '', lineas: [] };
    if (!g.mail && mailValido(p.mailProveedor)) g.mail = p.mailProveedor;
    g.lineas.push({ producto: p.producto, cantidad, costo: p.costo, motivo });
    porProveedor.set(k, g);
  }
  let fila = Math.max(filasO.length, 1) + 1;
  for (const g of porProveedor.values()) {
    const total = g.lineas.every((l) => l.costo !== null) ? Math.round(g.lineas.reduce((s, l) => s + l.costo * l.cantidad, 0) * 100) / 100 : null;
    borradores.push({
      fila: fila++,
      numero: siguienteN(),
      proveedor: g.proveedor || 'Sin proveedor',
      mail: g.mail,
      detalle: g.lineas.map((l) => `${cant(l.cantidad)} x ${l.producto}`).join('\n'),
      total,
      comentario: g.lineas.map((l) => `${l.producto}: ${l.motivo}`).join(' · '),
      lineas: g.lineas,
    });
  }
}
const claveBorradores = borradores.length ? clave('borradores', hoy) : '';
if (borradores.length) {
  extras.push({
    clave: claveBorradores,
    quien: 'vos',
    estado: 'borradores',
    cantidad: borradores.length,
    para: config.destinatarios,
    asunto: `${plural(borradores.length, 'orden de compra para revisar', 'órdenes de compra para revisar')}`,
    texto: [
      'Hola:',
      '',
      `Armamos ${plural(borradores.length, 'borrador', 'borradores')} con lo que hay que reponer:`,
      '',
      ...borradores.flatMap((b) => [
        `N° ${b.numero} — ${b.proveedor}${b.total !== null ? ` (total estimado ${pesos(b.total)})` : ''}${b.mail ? '' : ' — sin mail del proveedor'}:`,
        ...b.lineas.map((l) => `• ${cant(l.cantidad)} x ${l.producto} (${l.motivo})`),
        '',
      ]),
      'Revisalas en la planilla, cambiá lo que quieras y poné «Enviar» en «Estado»: recién ahí se las mandamos a cada proveedor.',
    ].join('\n'),
  });
}

return [
  {
    json: {
      hoja,
      columnas: col,
      nuevas: nuevas.map((n) => celda(hoja, 1, n.columna, n.titulo)),
      cambios,
      avisos,
      extras,
      resumen: null,
      borradores,
      claveBorradores,
      aRevisar,
      conVentas: diasHistoria > 0,
      ids: [...avisos.map((a) => a.clave), ...extras.map((e) => e.clave)].join(','),
    },
  },
];
