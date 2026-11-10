// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir estados
// @incluir gastos
// @incluir comprobantes
// Control de gastos y proveedores, con la planilla de gastos (la que llena
// «Facturas recibidas a planilla»):
// 1. Facturas repetidas: el mismo comprobante dos veces (aunque esté escrito
//    distinto) o, sin número, el mismo proveedor, fecha y monto.
// 2. Órdenes de compra (si elegiste la planilla): cada factura de los últimos
//    60 días se busca entre las órdenes «Enviada» o «Recibida» de ese
//    proveedor. La orden queda con el comprobante en «Factura» y, si el monto
//    difiere más que la tolerancia (o no hay orden), te avisamos.
// 3. Precios (si elegiste la planilla de precios de Facturas): los productos
//    que el proveedor cobró más caro que la vez anterior.
// 4. Presupuesto del mes por categoría o área (si elegiste la planilla):
//    gastado, disponible y % usado; aviso al llegar al % elegido y al pasarse.
// Cada aviso sale una vez (tiene su clave). Nada se borra ni se cambia en la
// planilla de gastos.
const MAX_POR_SECCION = 30;
const DIAS_REPETIDAS = 90;
const DIAS_ORDENES = 60;
const DIAS_PRECIOS = 30;
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const leidas = $input.all().map((i) => i.json);
const leida = (papel) => {
  const i = pedidos.findIndex((p) => p.papel === papel);
  return i < 0 ? null : leidas[i];
};
const { hoy } = ahoraEnArgentina();
const entre = (v, defecto, min, max) => {
  const n = Number(v);
  return Math.min(max, Math.max(min, Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : defecto));
};
const tolerancia = entre(config.tolerancia, 5, 0, 100);
const aumento = entre(config.aumento, 10, 1, 500);
const avisoPresupuesto = entre(config.avisoPresupuesto, 80, 1, 100);
const pct = (x) => `${x > 0 ? '+' : ''}${Math.round(x)}%`;
const hallazgos = [];
const avisar = (seccion, claveAviso, texto) => hallazgos.push({ seccion, clave: claveAviso, texto });
const cuantos = (seccion) => hallazgos.filter((h) => h.seccion === seccion).length;

// --- La planilla de gastos ---
const hojaGastos = hojaDeGrilla(leida('gastos'), config.gastosGid, [/gasto/, /factura/]);
if (!hojaGastos) throw new Error('vz: La planilla de gastos no tiene ninguna pestaña.');
const filasG = filasDeGrilla(hojaGastos);
const cg = columnas(filasG[0] ?? [], { ...ALIAS_GASTOS, area: ['area', 'departamento', 'sector', 'centro de costo'] });
const faltanG = [['proveedor', '«Proveedor»'], ['monto', '«Monto»']].filter(([k]) => cg[k] === undefined);
if (faltanG.length) {
  throw new Error(`vz: A tu planilla de gastos le falta ${enumerar(faltanG.map(([, t]) => t))}. Usá la que llena «Facturas recibidas a planilla» o la planilla modelo.`);
}
const dato = (f, k) => (cg[k] === undefined ? '' : f[cg[k]]);
const facturas = filasG
  .slice(1)
  .map((f, i) => {
    const fecha = fechaISO(dato(f, 'fecha')) || fechaISO(dato(f, 'fechaCarga'));
    const g = {
      fila: i + 2,
      proveedor: texto(dato(f, 'proveedor')),
      cuit: texto(dato(f, 'cuit')),
      comprobante: texto(dato(f, 'comprobante')),
      fecha,
      monto: numero(dato(f, 'monto')),
      categoria: texto(dato(f, 'categoria')),
      area: texto(dato(f, 'area')),
    };
    g.clave = claveComprobante(g);
    g.emisor = emisorDe(g.cuit, g.proveedor);
    return g;
  })
  .filter((g) => g.proveedor && g.monto !== null);
const nombreDe = (g) => `${g.comprobante || 'La factura'} de ${g.proveedor}`;
const filaTexto = (filas) => (filas.length > 1 ? `filas ${enumerar(filas.map(String))}` : `fila ${filas[0]}`);

// --- 1. Repetidas ---
const reciente = (g) => g.fecha && diasEntre(g.fecha, hoy) <= DIAS_REPETIDAS;
const grupos = new Map();
for (const g of facturas) {
  // Con número: emisor, tipo, letra y número. Sin número: emisor, fecha y monto.
  const k = g.clave ? `n|${g.clave}` : g.emisor && g.fecha && g.monto ? `s|${g.emisor}|${g.fecha}|${g.monto}` : '';
  if (!k) continue;
  grupos.set(k, [...(grupos.get(k) ?? []), g]);
}
for (const [k, lista] of grupos) {
  if (lista.length < 2 || !lista.some(reciente)) continue;
  const filas = lista.map((g) => g.fila);
  const montos = [...new Set(lista.map((g) => g.monto))];
  const primero = lista[0];
  if (k.startsWith('s|')) {
    avisar('repetidas', clave('rep', huellaTexto(k)), `${primero.proveedor}: ${plural(lista.length, 'factura', 'facturas')} sin número del ${fechaTexto(primero.fecha)} por ${pesos(primero.monto)} (${filaTexto(filas)}). ¿Es la misma cargada dos veces?`);
  } else if (montos.length === 1) {
    avisar('repetidas', clave('rep', huellaTexto(k)), `${nombreDe(primero)} por ${pesos(primero.monto)} está ${lista.length === 2 ? 'dos veces' : `${lista.length} veces`} (${filaTexto(filas)}).`);
  } else {
    avisar('repetidas', clave('rep', huellaTexto(`${k}|${montos.join('|')}`)), `${nombreDe(primero)} aparece con montos distintos: ${enumerar(lista.map((g) => `${pesos(g.monto)} en la fila ${g.fila}`))}. Revisá cuál está bien.`);
  }
}

// --- 2. Órdenes de compra ---
const resumenOrdenes = { revisadas: 0, vinculadas: 0 };
const cambiosOrdenes = [];
let nuevasOrdenes = [];
let hojaOrdenesRango = '';
if (config.ordenes) {
  const hojaO = hojaDeGrilla(leida('ordenes'), config.ordenesGid, [/orden/, /compra/]);
  if (!hojaO) throw new Error('vz: La planilla de órdenes de compra no tiene ninguna pestaña.');
  hojaOrdenesRango = rangoHoja(hojaO.properties?.title ?? 'Hoja 1');
  const filasO = filasDeGrilla(hojaO);
  const { col, nuevas } = ubicarColumnas(filasO[0] ?? [], {
    numero: ['n°', 'nº', 'n', 'no', 'numero', 'nro', 'numero de orden'],
    fecha: ['fecha'],
    proveedor: ['proveedor'],
    total: ['total estimado', 'total', 'monto'],
    estado: ['estado'],
    factura: ['factura', 'facturas', 'comprobante', 'factura del proveedor'],
  }, {
    obligatorias: [['proveedor', '«Proveedor»'], ['estado', '«Estado»']],
    agregables: [['factura', 'Factura']],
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
    fecha: fechaISO(v[col.fecha]),
    proveedor: texto(v[col.proveedor]),
    total: col.total === undefined ? null : numero(v[col.total]),
    estado: estadoDe(v[col.estado], ESTADOS),
    facturas: texto(v[col.factura]).split(',').map(texto).filter(Boolean),
  })).filter((o) => o.proveedor);
  const mismoNumero = (a, b) => {
    const x = partesComprobante(a);
    const y = partesComprobante(b);
    return x.numero > 0 && x.numero === y.numero && x.pv === y.pv && x.tipo === y.tipo && (!x.letra || !y.letra || x.letra === y.letra);
  };
  const conOrdenes = (g) => ordenes.some((o) => mismoProveedor(o.proveedor, g.proveedor));
  const aRevisar = facturas
    .filter((g) => g.monto > 0 && g.clave && g.fecha && diasEntre(g.fecha, hoy) <= DIAS_ORDENES && conOrdenes(g))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.fila - b.fila);
  for (const g of aRevisar) {
    const ya = ordenes.some((o) => mismoProveedor(o.proveedor, g.proveedor) && o.facturas.some((c) => mismoNumero(c, g.comprobante)));
    if (ya) continue;
    resumenOrdenes.revisadas++;
    const candidatas = ordenes.filter(
      (o) =>
        mismoProveedor(o.proveedor, g.proveedor) &&
        (o.estado === 'enviada' || o.estado === 'recibida') &&
        o.facturas.length === 0 &&
        (!o.fecha || (diasEntre(o.fecha, g.fecha) >= -3 && diasEntre(o.fecha, g.fecha) <= 120)),
    );
    if (candidatas.length === 0) {
      avisar('ordenes', clave('sinorden', huellaTexto(g.clave)), `${nombreDe(g)} por ${pesos(g.monto)} (${fechaTexto(g.fecha)}) no tiene una orden de compra enviada o recibida.`);
      continue;
    }
    const distancia = (o) => (o.total === null ? Infinity : Math.abs(o.total - g.monto));
    const orden = candidatas.sort((a, b) => distancia(a) - distancia(b) || (a.fecha || '').localeCompare(b.fecha || ''))[0];
    orden.facturas.push(g.comprobante);
    cambiosOrdenes.push(celda(hojaOrdenesRango, orden.fila, col.factura, seguro(g.comprobante)));
    resumenOrdenes.vinculadas++;
    if (orden.total !== null && orden.total > 0) {
      const diferencia = ((g.monto - orden.total) / orden.total) * 100;
      if (Math.abs(diferencia) > tolerancia) {
        const n = orden.numero ? `N° ${orden.numero}` : `de la fila ${orden.fila}`;
        avisar('ordenes', clave('orden', huellaTexto(`${g.clave}|${orden.fila}|${orden.total}`)), `${nombreDe(g)} por ${pesos(g.monto)} no coincide con la orden ${n} (total estimado ${pesos(orden.total)}): ${pct(diferencia)}.`);
      }
    }
  }
  nuevasOrdenes = cambiosOrdenes.length ? nuevas.map((x) => celda(hojaOrdenesRango, 1, x.columna, x.titulo)) : [];
}

// --- 3. Precios de los proveedores ---
const resumenPrecios = { productos: 0 };
if (config.precios) {
  const hojaP = hojaDeGrilla(leida('precios'), config.preciosGid, [/precio/]);
  if (!hojaP) throw new Error('vz: La planilla de precios no tiene ninguna pestaña.');
  const filasP = filasDeGrilla(hojaP);
  const cp = columnas(filasP[0] ?? [], {
    fecha: ['fecha', 'fecha de la factura', 'emision'],
    proveedor: ['proveedor', 'emisor'],
    cuit: ['cuit'],
    comprobante: ['comprobante', 'factura', 'numero', 'nro'],
    producto: ['producto', 'articulo', 'descripcion', 'item', 'detalle'],
    precio: ['precio unitario', 'precio', 'unitario', 'costo', 'precio de compra'],
  });
  const faltanP = [['proveedor', '«Proveedor»'], ['producto', '«Producto»'], ['precio', '«Precio unitario»']].filter(([k]) => cp[k] === undefined);
  if (faltanP.length && filasP.length > 1) throw new Error(`vz: A tu planilla de precios le falta ${enumerar(faltanP.map(([, t]) => t))}.`);
  const porProducto = new Map();
  filasP.slice(1).forEach((f, i) => {
    const p = {
      fila: i + 2,
      fecha: fechaISO(f[cp.fecha]),
      proveedor: texto(f[cp.proveedor]),
      comprobante: texto(f[cp.comprobante]),
      producto: texto(f[cp.producto]).replace(/\s+/g, ' '),
      precio: numero(f[cp.precio]),
    };
    const emisor = emisorDe(f[cp.cuit], p.proveedor);
    if (!emisor || !p.producto || !p.fecha || p.precio === null || p.precio <= 0) return;
    const k = `${emisor}|${normalizar(p.producto)}`;
    porProducto.set(k, [...(porProducto.get(k) ?? []), p]);
  });
  resumenPrecios.productos = porProducto.size;
  for (const [k, lista] of porProducto) {
    lista.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.fila - b.fila);
    for (let i = 1; i < lista.length; i++) {
      const antes = lista[i - 1];
      const ahora = lista[i];
      if (ahora.fecha === antes.fecha || diasEntre(ahora.fecha, hoy) > DIAS_PRECIOS) continue;
      const suba = ((ahora.precio - antes.precio) / antes.precio) * 100;
      if (suba >= aumento) {
        avisar('precios', clave('precio', huellaTexto(`${k}|${ahora.fecha}|${ahora.precio}`)), `${ahora.producto} (${ahora.proveedor}): de ${pesos(antes.precio)} (${fechaTexto(antes.fecha)}) a ${pesos(ahora.precio)} (${fechaTexto(ahora.fecha)}), ${pct(suba)}.`);
      }
    }
  }
}

// --- 4. Presupuesto del mes ---
const resumenPresupuesto = { lineas: 0, sinPresupuesto: 0, mes: hoy.slice(0, 7) };
const cambiosPresupuesto = [];
if (config.presupuesto) {
  const hojaPr = hojaDeGrilla(leida('presupuesto'), config.presupuestoGid, [/presupuesto/]);
  if (!hojaPr) throw new Error('vz: La planilla de presupuesto no tiene ninguna pestaña.');
  const hojaPrRango = rangoHoja(hojaPr.properties?.title ?? 'Hoja 1');
  const filasPr = filasDeGrilla(hojaPr);
  const { col, nuevas } = ubicarColumnas(filasPr[0] ?? [], {
    nombre: ['categoria', 'area', 'departamento', 'sector', 'rubro', 'centro de costo'],
    monto: ['presupuesto mensual', 'presupuesto', 'monto', 'tope', 'limite'],
    gastado: ['gastado este mes', 'gastado', 'gastado en el mes'],
    disponible: ['disponible', 'queda', 'saldo'],
    uso: ['% usado', 'usado', 'porcentaje usado', 'uso'],
  }, {
    obligatorias: [['nombre', '«Categoría» (o «Área»)'], ['monto', '«Presupuesto mensual»']],
    agregables: [['gastado', 'Gastado este mes'], ['disponible', 'Disponible'], ['uso', '% usado']],
    planilla: 'presupuesto',
  });
  const porArea = ['area', 'departamento', 'sector', 'centro de costo'].includes(normalizar(filasPr[0][col.nombre]));
  const campo = porArea ? 'area' : 'categoria';
  if (cg[campo] === undefined) {
    throw new Error(`vz: Para el presupuesto, tu planilla de gastos necesita la columna «${porArea ? 'Área' : 'Categoría'}»${porArea ? '' : ' (la completa «Facturas recibidas a planilla»)'}.`);
  }
  const mes = resumenPresupuesto.mes;
  const gastado = new Map();
  for (const g of facturas) {
    if (!g.fecha || g.fecha.slice(0, 7) !== mes) continue;
    const k = normalizar(g[campo]) || '(sin categoría)';
    gastado.set(k, (gastado.get(k) ?? 0) + g.monto);
  }
  const conPresupuesto = new Set();
  const redondo = (n) => Math.round(n * 100) / 100;
  filasPr.slice(1).forEach((f, i) => {
    const fila = i + 2;
    const nombre = texto(f[col.nombre]);
    const tope = numero(f[col.monto]);
    if (!nombre || tope === null || tope <= 0) return;
    conPresupuesto.add(normalizar(nombre));
    resumenPresupuesto.lineas++;
    const usado = redondo(gastado.get(normalizar(nombre)) ?? 0);
    const disponible = redondo(tope - usado);
    const uso = Math.round((usado / tope) * 100);
    // Solo se escribe lo que cambió.
    if (numero(f[col.gastado]) !== usado) cambiosPresupuesto.push(celda(hojaPrRango, fila, col.gastado, usado));
    if (numero(f[col.disponible]) !== disponible) cambiosPresupuesto.push(celda(hojaPrRango, fila, col.disponible, disponible));
    // «85%» queda en la planilla como el número 0,85 con formato de porcentaje.
    const usoAnotado = numero(f[col.uso]);
    if (usoAnotado === null || Math.round(usoAnotado * 100) !== uso) cambiosPresupuesto.push(celda(hojaPrRango, fila, col.uso, `${uso}%`));
    if (usado >= tope) {
      avisar('presupuesto', clave('presu', mes, nombre, 'tope'), `${nombre}: gastaste ${pesos(usado)} de ${pesos(tope)} (${uso}%), ${pesos(redondo(usado - tope))} más de lo previsto para el mes.`);
    } else if (uso >= avisoPresupuesto) {
      avisar('presupuesto', clave('presu', mes, nombre, avisoPresupuesto), `${nombre}: ya va el ${uso}% del presupuesto del mes (${pesos(usado)} de ${pesos(tope)}; quedan ${pesos(disponible)}).`);
    }
  });
  resumenPresupuesto.sinPresupuesto = redondo([...gastado].filter(([k]) => !conPresupuesto.has(k)).reduce((s, [, v]) => s + v, 0));
  if (cambiosPresupuesto.length) cambiosPresupuesto.unshift(...nuevas.map((x) => celda(hojaPrRango, 1, x.columna, x.titulo)));
}

// En el mail van hasta MAX_POR_SECCION por sección (las claves de las demás no se marcan: salen otro día).
const elegidos = [];
for (const seccion of ['repetidas', 'ordenes', 'precios', 'presupuesto']) {
  elegidos.push(...hallazgos.filter((h) => h.seccion === seccion).slice(0, MAX_POR_SECCION));
}

return [
  {
    json: {
      hallazgos: elegidos,
      ids: elegidos.map((h) => h.clave).join(','),
      ordenes: { hayQueAnotar: cambiosOrdenes.length > 0, cuerpo: { valueInputOption: 'USER_ENTERED', data: [...nuevasOrdenes, ...cambiosOrdenes] } },
      presupuesto: { hayQueAnotar: cambiosPresupuesto.length > 0, cuerpo: { valueInputOption: 'USER_ENTERED', data: cambiosPresupuesto } },
      resumen: {
        facturas: facturas.length,
        repetidas: cuantos('repetidas'),
        ordenes: config.ordenes ? resumenOrdenes : null,
        precios: config.precios ? resumenPrecios : null,
        presupuesto: config.presupuesto ? resumenPresupuesto : null,
      },
    },
  },
];
