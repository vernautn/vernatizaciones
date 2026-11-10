// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir presupuestos
// @incluir gastos
// Los números del negocio, con tu planilla de ventas (y, si las elegiste, la
// de gastos y la de costos). Todo se calcula hasta ayer, el último día cerrado:
// - el mes: ventas, cantidad, ticket promedio, contra el mes anterior a la
//   misma altura, y cómo cerraría (lo vendido + lo que solés vender cada día de
//   la semana, según las últimas 8 semanas);
// - el objetivo del mes, si lo cargaste;
// - ayer contra un día igual de las últimas 8 semanas (si fue menos de la
//   mitad o más del doble, te avisamos);
// - el resultado: ventas menos los gastos de tu planilla;
// - tus clientes: los que más compran (y cuánto dejan, si hay costos), nuevos,
//   los que vuelven y la retención.
// No usa IA: son cuentas sobre tus planillas. Los resultados van al panel
// («Indicadores») y los avisos, por mail.
const SEMANAS = 8;
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const leidas = $input.all().map((i) => i.json);
const leida = (papel) => {
  const i = pedidos.findIndex((p) => p.papel === papel);
  return i < 0 ? null : leidas[i];
};
const hoy = hoyISO();
const corte = sumarDias(hoy, -1);
const redondo = (n) => Math.round(n * 100) / 100;
const porcentaje = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const variacion = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null);
const diaSemana = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const finDeMes = (iso) => {
  const [a, m] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
};
const mesAnterior = (clave) => {
  const [a, m] = clave.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
};

// --- Los costos (opcional): para saber cuánto deja cada venta ---
let costos = null;
if (leida('costos')) {
  const hojaC = hojaDeGrilla(leida('costos'), config.costosGid, [/costo/, /stock/, /precio/, /producto/]);
  const filasC = hojaC ? filasDeGrilla(hojaC) : [];
  const cc = columnas(filasC[0] ?? [], {
    producto: ['producto', 'articulo', 'descripcion', 'nombre', 'item'],
    costo: ['costo', 'costo unitario', 'precio de costo', 'precio de compra'],
  });
  if (cc.producto === undefined || cc.costo === undefined) throw new Error('vz: La planilla de costos necesita las columnas «Producto» y «Costo».');
  costos = filasC
    .slice(1)
    .map((f) => ({ producto: texto(f[cc.producto]), precio: numero(f[cc.costo]) }))
    .filter((c) => c.producto && c.precio !== null)
    .map((c) => ({ ...c, clave: normalizar(c.producto) }));
}

// --- Las ventas (todas: también las de mostrador, sin cliente) ---
const hojaV = hojaDeGrilla(leida('ventas'), config.ventasGid, [/venta/, /ingreso/]);
if (!hojaV) throw new Error('vz: La planilla de ventas no tiene ninguna pestaña.');
const filasV = filasDeGrilla(hojaV);
const cv = columnas(filasV[0] ?? [], {
  fecha: ['fecha', 'dia', 'fecha de venta', 'fecha de pago'],
  cliente: ['cliente', 'nombre', 'comprador', 'pagador'],
  mail: ['mail', 'email', 'e-mail', 'mail del cliente', 'correo'],
  producto: ['producto', 'productos', 'articulo', 'item', 'detalle', 'descripcion', 'concepto'],
  cantidad: ['cantidad', 'unidades', 'cant'],
  monto: ['monto', 'importe', 'total', 'precio'],
});
const faltan = [['fecha', '«Fecha»'], ['monto', '«Monto»']].filter(([k]) => cv[k] === undefined);
if (faltan.length) throw new Error(`vz: En tu planilla de ventas falta ${enumerar(faltan.map(([, t]) => t))}. Fijate en la planilla modelo qué columnas lleva.`);
const ANONIMO = /^(|consumidor final|cliente de mercado pago|cliente|varios|mostrador)$/;
const dato = (f, k) => (cv[k] === undefined ? '' : f[cv[k]]);
const ventas = [];
for (const f of filasV.slice(1)) {
  const fecha = fechaISO(dato(f, 'fecha'));
  const monto = numero(dato(f, 'monto'));
  if (!fecha || fecha > corte || monto === null) continue;
  const nombre = texto(dato(f, 'cliente')).replace(/\s+/g, ' ');
  const mail = texto(dato(f, 'mail')).toLowerCase();
  const anonimo = ANONIMO.test(normalizar(nombre)) && !mailValido(mail);
  // El costo de lo vendido, si se reconocen todos los productos de la venta.
  let costo = null;
  if (costos && cv.producto !== undefined) {
    const cant = cv.cantidad === undefined ? null : numero(f[cv.cantidad]);
    const lineas = cant !== null ? [{ cantidad: cant, producto: texto(f[cv.producto]) }] : leerDetalle(f[cv.producto]);
    const conCosto = lineas.map((l) => ({ ...l, item: precioDe(l.producto, costos) }));
    if (conCosto.length && conCosto.every((l) => l.item)) costo = conCosto.reduce((s, l) => s + l.item.precio * l.cantidad, 0);
  }
  ventas.push({ fecha, monto, costo, id: anonimo ? '' : mailValido(mail) ? mail : normalizar(nombre), nombre: anonimo ? '' : nombre });
}

// --- Por día y por mes ---
const porFecha = new Map();
for (const v of ventas) porFecha.set(v.fecha, (porFecha.get(v.fecha) ?? 0) + v.monto);
const delDia = (iso) => porFecha.get(iso) ?? 0;
const entre = (desde, hasta) => ventas.filter((v) => v.fecha >= desde && v.fecha <= hasta);
const suma = (lista) => redondo(lista.reduce((s, v) => s + v.monto, 0));
const primera = ventas.reduce((m, v) => (v.fecha < m ? v.fecha : m), corte);
const diasDeHistoria = diasEntre(primera, corte) + 1;

// Lo que solés vender un día de la semana: el promedio de los últimos 8 (sin contar el propio día).
const habitual = (iso) => {
  let total = 0;
  for (let i = 1; i <= SEMANAS; i++) total += delDia(sumarDias(iso, -7 * i));
  return total / SEMANAS;
};
// Para lo que falta del mes: el promedio de los últimos 8 de ese día de la semana, hasta el corte.
const habitualPorDia = [0, 1, 2, 3, 4, 5, 6].map((d) => {
  let total = 0;
  let n = 0;
  for (let i = 0; n < SEMANAS && i < SEMANAS * 7 + 7; i++) {
    const iso = sumarDias(corte, -i);
    if (diaSemana(iso) === d) {
      total += delDia(iso);
      n++;
    }
  }
  return n ? total / n : 0;
});

const claveMes = corte.slice(0, 7);
const desdeMes = `${claveMes}-01`;
const dia = Number(corte.slice(8, 10));
const dias = finDeMes(corte);
const delMes = entre(desdeMes, corte);
const ventasMes = suma(delMes);
const claveAnterior = mesAnterior(claveMes);
const diasAnterior = finDeMes(`${claveAnterior}-01`);
const anteriorMismaAltura = suma(entre(`${claveAnterior}-01`, `${claveAnterior}-${String(Math.min(dia, diasAnterior)).padStart(2, '0')}`));
const anteriorCompleto = suma(entre(`${claveAnterior}-01`, `${claveAnterior}-${String(diasAnterior).padStart(2, '0')}`));
let proyeccion = null;
if (diasDeHistoria >= 28) {
  let resto = 0;
  for (let d = dia + 1; d <= dias; d++) resto += habitualPorDia[diaSemana(`${claveMes}-${String(d).padStart(2, '0')}`)];
  proyeccion = Math.round(ventasMes + resto);
}

// --- El objetivo del mes ---
const monto = Math.max(0, Number(config.objetivoMensual) || 0);
let objetivo = null;
if (monto > 0) {
  const esperado = (monto * dia) / dias;
  objetivo = {
    monto,
    avance: porcentaje(ventasMes, monto),
    ritmo: variacion(ventasMes, esperado),
    falta: redondo(Math.max(0, monto - ventasMes)),
    porDia: dias - dia > 0 ? redondo(Math.max(0, monto - ventasMes) / (dias - dia)) : null,
  };
}

// --- Ayer contra un día igual ---
const ventasAyer = redondo(delDia(corte));
const habitualAyer = diasDeHistoria >= 28 ? redondo(habitual(corte)) : null;
let anomalia = '';
if (habitualAyer !== null && habitualAyer > 0) {
  if (ventasAyer < habitualAyer * 0.5) anomalia = 'baja';
  else if (ventasAyer > habitualAyer * 2) anomalia = 'alta';
}

// --- Los últimos 30 días y los últimos 12 meses ---
const porDia = [];
for (let i = 29; i >= 0; i--) porDia.push({ fecha: sumarDias(corte, -i), ventas: redondo(delDia(sumarDias(corte, -i))) });
const meses = [];
for (let i = 0, k = claveMes; i < 12; i++, k = mesAnterior(k)) meses.unshift(k);
const ventasPorMes = new Map();
for (const v of ventas) ventasPorMes.set(v.fecha.slice(0, 7), (ventasPorMes.get(v.fecha.slice(0, 7)) ?? 0) + v.monto);

// --- Los gastos (opcional) ---
let gastosPorMes = null;
if (leida('gastos')) {
  const hojaG = hojaDeGrilla(leida('gastos'), config.gastosGid, [/gasto/, /factura/]);
  const filasG = hojaG ? filasDeGrilla(hojaG) : [];
  const cg = columnas(filasG[0] ?? [], ALIAS_GASTOS);
  if (cg.monto === undefined && filasG.length > 1) throw new Error('vz: A tu planilla de gastos le falta la columna «Monto».');
  gastosPorMes = new Map();
  for (const f of filasG.slice(1)) {
    const fecha = fechaISO(cg.fecha === undefined ? '' : f[cg.fecha]) || fechaISO(cg.fechaCarga === undefined ? '' : f[cg.fechaCarga]);
    const m = numero(f[cg.monto]);
    if (!fecha || fecha > corte || m === null) continue;
    gastosPorMes.set(fecha.slice(0, 7), (gastosPorMes.get(fecha.slice(0, 7)) ?? 0) + m);
  }
}
const porMes = meses.map((m) => ({ mes: m, ventas: redondo(ventasPorMes.get(m) ?? 0), gastos: gastosPorMes ? redondo(gastosPorMes.get(m) ?? 0) : null }));
let resultado = null;
const conCosto = delMes.filter((v) => v.costo !== null);
if (gastosPorMes || conCosto.length) {
  const gastos = gastosPorMes ? redondo(gastosPorMes.get(claveMes) ?? 0) : null;
  resultado = {
    gastos,
    resultado: gastos === null ? null : redondo(ventasMes - gastos),
    margen: gastos === null ? null : porcentaje(ventasMes - gastos, ventasMes),
    // Lo que costó lo vendido (de las ventas en las que reconocimos los productos) y qué parte de las ventas cubre.
    costoVendido: conCosto.length ? redondo(conCosto.reduce((s, v) => s + v.costo, 0)) : null,
    gananciaBruta: conCosto.length ? redondo(conCosto.reduce((s, v) => s + v.monto - v.costo, 0)) : null,
    cobertura: conCosto.length ? porcentaje(suma(conCosto), ventasMes) : null,
  };
}

// --- Los clientes (las ventas con cliente, últimos 12 meses) ---
const desdeAnio = sumarDias(corte, -364);
const delAnio = ventas.filter((v) => v.fecha >= desdeAnio);
const conCliente = delAnio.filter((v) => v.id);
const porCliente = new Map();
for (const v of conCliente) {
  const c = porCliente.get(v.id) ?? { nombre: v.nombre, ventas: 0, cantidad: 0, dias: new Set(), margen: 0, conCosto: 0 };
  if (v.nombre) c.nombre = v.nombre;
  c.ventas += v.monto;
  c.dias.add(v.fecha);
  if (v.costo !== null) {
    c.margen += v.monto - v.costo;
    c.conCosto++;
  }
  c.cantidad++;
  porCliente.set(v.id, c);
}
const primeraCompra = new Map();
for (const v of ventas) if (v.id && (!primeraCompra.has(v.id) || v.fecha < primeraCompra.get(v.id))) primeraCompra.set(v.id, v.fecha);
const delMesConCliente = new Set(delMes.filter((v) => v.id).map((v) => v.id));
const nuevos = [...delMesConCliente].filter((id) => primeraCompra.get(id) >= desdeMes).length;
// Retención: de quienes compraron entre 180 y 91 días atrás, cuántos volvieron en los últimos 90.
const idsEntre = (desde, hasta) => new Set(ventas.filter((v) => v.id && v.fecha >= desde && v.fecha <= hasta).map((v) => v.id));
const base = idsEntre(sumarDias(corte, -179), sumarDias(corte, -90));
const recientes = idsEntre(sumarDias(corte, -89), corte);
const volvieron = [...base].filter((id) => recientes.has(id)).length;
const clientes = {
  identificadas: porcentaje(suma(conCliente), suma(delAnio)),
  activos: recientes.size,
  nuevos,
  recurrentes: delMesConCliente.size - nuevos,
  retencion: base.size >= 5 ? porcentaje(volvieron, base.size) : null,
  baseRetencion: base.size,
  recompra: porCliente.size >= 5 ? porcentaje([...porCliente.values()].filter((c) => c.dias.size >= 2).length, porCliente.size) : null,
  top: [...porCliente.values()]
    .sort((a, b) => b.ventas - a.ventas)
    .slice(0, 10)
    .map((c) => ({
      nombre: (c.nombre || 'Sin nombre').slice(0, 60),
      ventas: redondo(c.ventas),
      compras: c.cantidad,
      // Cuánto dejó, si en todas sus compras reconocimos los productos.
      margen: c.conCosto === c.cantidad ? redondo(c.margen) : null,
    })),
};

const indicadores = {
  version: 1,
  corte,
  mes: {
    clave: claveMes,
    ventas: ventasMes,
    cantidad: delMes.length,
    ticket: delMes.length ? redondo(ventasMes / delMes.length) : null,
    dia,
    dias,
    anteriorMismaAltura,
    anteriorCompleto,
    variacion: variacion(ventasMes, anteriorMismaAltura),
    proyeccion,
  },
  objetivo,
  ayer: { fecha: corte, ventas: ventasAyer, cantidad: entre(corte, corte).length, habitual: habitualAyer, anomalia },
  porDia,
  porMes,
  resultado,
  clientes,
};

// --- Los avisos por mail (una vez cada uno) ---
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const nombreMes = MESES[Number(claveMes.slice(5, 7)) - 1];
const avisos = [];
if (anomalia) {
  const d = DIAS[diaSemana(corte)];
  avisos.push({
    clave: clave('anomalia', corte),
    asunto: anomalia === 'baja' ? `Ayer vendiste mucho menos que un ${d} normal` : `Ayer vendiste mucho más que un ${d} normal`,
    texto:
      anomalia === 'baja'
        ? `Ayer (${d} ${fechaTexto(corte)}) vendiste ${pesos(ventasAyer)}. Un ${d} solés vender ${pesos(habitualAyer)} (el promedio de los últimos ${SEMANAS}): fue menos de la mitad. Puede ser un feriado o un día flojo; también que falte cargar ventas en la planilla.`
        : `Ayer (${d} ${fechaTexto(corte)}) vendiste ${pesos(ventasAyer)}. Un ${d} solés vender ${pesos(habitualAyer)} (el promedio de los últimos ${SEMANAS}): fue más del doble. Si no esperabas un día así, revisá que no haya ventas cargadas dos veces.`,
  });
}
if (objetivo && ventasMes >= monto) {
  avisos.push({
    clave: clave('objetivo', claveMes),
    asunto: `Llegaste al objetivo de ${nombreMes}`,
    texto: `Con las ventas de ayer llegaste al objetivo de ${nombreMes}: vendiste ${pesos(ventasMes)} de ${pesos(monto)}, ${dias === dia ? 'justo al cierre del mes' : `y todavía ${dias - dia === 1 ? 'queda 1 día' : `quedan ${dias - dia} días`} de mes`}.`,
  });
}

return [{ json: { indicadores, avisos, ids: avisos.map((a) => a.clave).join(','), ventas: ventas.length } }];
