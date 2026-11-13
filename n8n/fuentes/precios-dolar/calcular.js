// @incluir planillas
// @incluir grilla
// @incluir celdas
// Los precios en pesos de la planilla, según el precio en dólares de cada
// producto y la cotización del día (dolarapi.com: oficial, blue, MEP…).
//
// Precio en pesos = dólares × cotización × (1 + margen %), redondeado hacia
// arriba al múltiplo elegido. Una fila se actualiza si todavía no tiene
// precio en pesos o «Dólar usado», si el dólar cambió al menos el «umbral»
// desde el que usó, o si su precio no coincide con su dólar usado (cambiaron
// los dólares o el margen de la fila). Las filas con «No» en «Actualizar» no
// se tocan. Si la cotización salta más de SALTO_SOSPECHOSO de golpe, no se
// toca nada y se avisa: puede ser un error de la fuente.
const SALTO_SOSPECHOSO = 0.25;
const MAX_EN_EL_MAIL = 20;
const CASAS = {
  oficial: 'oficial',
  blue: 'blue',
  bolsa: 'MEP (bolsa)',
  contadoconliqui: 'contado con liquidación',
  mayorista: 'mayorista',
  tarjeta: 'tarjeta',
};

const config = $('Datos de la configuración').first().json;
const casa = CASAS[config.cotizacion] ? config.cotizacion : 'oficial';
const nombreDolar = `dólar ${CASAS[casa]}`;
const umbral = Math.max(0, numero(config.umbral) ?? 0) / 100;
const margenGeneral = numero(config.margen) ?? 0;
const redondeo = Math.max(1, numero(config.redondeo) ?? 1);

// --- La cotización ---
const cotizacion = $('Pedir la cotización').first().json;
const dolar = numero(cotizacion?.venta);
if (!dolar || dolar <= 0) {
  throw new Error(`vz: No pudimos ver la cotización del ${nombreDolar}. Lo volvemos a intentar en la próxima vuelta.`);
}

// --- La planilla ---
const hoja = hojaDeGrilla($input.first().json, config.gid, [/precio/, /lista/, /producto/, /stock/]);
if (!hoja) throw new Error('vz: No encontramos ninguna pestaña en tu planilla de precios.');
const titulo = rangoHoja(hoja.properties.title);
const filas = filasDeGrilla(hoja);
const { col, nuevas } = ubicarColumnas(
  filas[0] ?? [],
  {
    producto: ['producto', 'productos', 'articulo', 'descripcion', 'nombre', 'item', 'detalle'],
    usd: ['precio usd', 'precio en dolares', 'precio en usd', 'precio u$s', 'precio us$', 'usd', 'u$s', 'us$', 'dolares', 'costo usd', 'costo en dolares', 'costo u$s'],
    margen: ['margen', 'margen %', '% margen', 'margen (%)', 'recargo', 'recargo %'],
    precio: ['precio', 'precio en pesos', 'precio ars', 'precio $', 'precio de venta', 'pesos'],
    dolarUsado: ['dolar usado', 'cotizacion usada', 'cotizacion'],
    actualizado: ['actualizado el', 'actualizado', 'ultima actualizacion'],
    actualizar: ['actualizar', 'actualizar precio', 'automatico'],
  },
  {
    planilla: 'precios',
    obligatorias: [['usd', '«Precio USD» (el precio en dólares de cada producto)']],
    agregables: [
      ['precio', 'Precio en pesos'],
      ['dolarUsado', 'Dólar usado'],
      ['actualizado', 'Actualizado el'],
    ],
  },
);

const redondear = (n) => Math.ceil(n / redondeo - 1e-9) * redondeo;
const enPesos = (usd, margen, cot) => redondear(usd * cot * (1 + margen / 100));
const variacion = (a, b) => (b ? a / b - 1 : 0);
const porcentaje = (x) => `${x > 0 ? '+' : ''}${(x * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`;

const candidatas = [];
for (let i = 1; i < Math.min(filas.length, 5000); i++) {
  const f = filas[i];
  const usd = numero(f[col.usd]);
  if (usd === null || usd <= 0) continue;
  if (col.actualizar !== undefined && /^(no|n|fijo|manual)$/.test(normalizar(f[col.actualizar]))) continue;
  const margen = col.margen !== undefined && numero(f[col.margen]) !== null ? numero(f[col.margen]) : margenGeneral;
  const actual = numero(f[col.precio]);
  const usado = numero(f[col.dolarUsado]);
  candidatas.push({ fila: i + 1, producto: texto(f[col.producto]) || `Fila ${i + 1}`, usd, margen, actual, usado });
}

// El dólar que se usó la última vez (el más repetido), para comparar.
const usados = candidatas.map((c) => c.usado).filter((u) => u);
const conteo = new Map();
for (const u of usados) conteo.set(u, (conteo.get(u) ?? 0) + 1);
const anterior = [...conteo.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;

const salida = (json) => [{ json: { hayCambios: false, avisar: false, cuerpo: null, asunto: '', texto: '', ...json } }];
const hoy = hoyISO();

if (anterior && Math.abs(variacion(dolar, anterior)) > SALTO_SOSPECHOSO) {
  const detalle = `El ${nombreDolar} figura a ${pesos(dolar)} y la última vez usamos ${pesos(anterior)} (${porcentaje(variacion(dolar, anterior))}). Es un salto muy grande: puede ser un error de la fuente, así que no tocamos tus precios. Si el cambio es real, borrá la columna «Dólar usado» y probala de nuevo.`;
  return salida({
    resultado: 'error',
    detalle,
    avisar: true,
    asunto: `Revisá el ${nombreDolar}: no actualizamos tus precios`,
    texto: `Hola,\n\n${detalle}\n\nvernatizaciones`,
  });
}

const cambios = [];
for (const c of candidatas) {
  const nuevo = enPesos(c.usd, c.margen, dolar);
  const conSuDolar = c.usado ? enPesos(c.usd, c.margen, c.usado) : null;
  const motivo =
    c.actual === null ? 'sin precio' :
    !c.usado ? 'sin dólar usado' :
    dolar !== c.usado && Math.abs(variacion(dolar, c.usado)) >= umbral ? 'dólar' :
    Math.abs(c.actual - conSuDolar) >= redondeo ? 'precio' : null;
  if (!motivo) continue;
  cambios.push({ ...c, nuevo, motivo });
}

const deCambio = anterior && anterior !== dolar ? ` (antes ${pesos(anterior)}, ${porcentaje(variacion(dolar, anterior))})` : '';
if (cambios.length === 0) {
  const detalle = candidatas.length === 0
    ? 'Tu planilla de precios no tiene productos con precio en dólares: no había nada para actualizar.'
    : anterior === dolar
      ? `El ${nombreDolar} sigue a ${pesos(dolar)}, como la última vez: tus precios quedan como están.`
      : `El ${nombreDolar} está a ${pesos(dolar)}${deCambio}: no cambió lo suficiente, tus precios quedan como están.`;
  return salida({ resultado: 'ok', detalle });
}

// Todo en un solo values:batchUpdate, con los títulos de las columnas nuevas.
const data = nuevas.map((n) => celda(titulo, 1, n.columna, n.titulo));
for (const c of cambios) {
  data.push(celda(titulo, c.fila, col.precio, c.nuevo));
  data.push(celda(titulo, c.fila, col.dolarUsado, dolar));
  data.push(celda(titulo, c.fila, col.actualizado, hoy));
}

const nuevos = cambios.filter((c) => c.actual === null).length;
const lineas = cambios
  .slice(0, MAX_EN_EL_MAIL)
  .map((c) => `• ${c.producto}: ${c.actual === null ? 'nuevo' : pesos(c.actual)} → ${pesos(c.nuevo)} (U$S ${c.usd.toLocaleString('es-AR')}${c.margen ? ` + ${c.margen}%` : ''})`);
const resto = cambios.length > MAX_EN_EL_MAIL ? [`… y ${cambios.length - MAX_EN_EL_MAIL} más (están en la planilla).`] : [];
const cuantos = plural(cambios.length, 'precio', 'precios');
const detalle = `Actualizamos ${cuantos} con el ${nombreDolar} a ${pesos(dolar)}${deCambio}.${nuevos ? ` ${nuevos === 1 ? 'Uno no tenía' : `${nuevos} no tenían`} precio en pesos todavía.` : ''}`;

return salida({
  hayCambios: true,
  avisar: config.avisar === 'si',
  cuerpo: { valueInputOption: 'USER_ENTERED', data },
  resultado: 'ok',
  detalle,
  asunto: `Actualizamos ${cuantos} con el ${nombreDolar} (${pesos(dolar)})`,
  texto: [
    'Hola,',
    '',
    `${detalle}`,
    '',
    ...lineas,
    ...resto,
    '',
    `Precio en pesos = precio en dólares × ${pesos(dolar)}${margenGeneral ? ` + ${margenGeneral}% de margen (o el de cada fila)` : ''}, redondeado hacia arriba${redondeo > 1 ? ` a ${pesos(redondeo)}` : ''}.`,
    'Si querés dejar fijo el precio de un producto, poné «No» en la columna «Actualizar».',
    '',
    'vernatizaciones',
  ].join('\n'),
});
