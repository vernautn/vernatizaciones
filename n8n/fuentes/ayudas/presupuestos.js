// --- Presupuestos (n8n/fuentes/ayudas/presupuestos.js; va después de «planillas» y «grilla») ---
const ALIAS_PRESUPUESTOS = {
  numero: ['n°', 'nº', 'n', 'no', 'numero', 'nro', 'numero de presupuesto', 'presupuesto'],
  fecha: ['fecha'],
  cliente: ['cliente', 'nombre'],
  mail: ['mail', 'email', 'e-mail', 'correo'],
  detalle: ['detalle', 'items', 'productos', 'descripcion', 'pedido'],
  total: ['total', 'monto', 'importe'],
  estado: ['estado'],
  enviado: ['enviado el', 'enviado', 'fecha de envio'],
  vence: ['vence', 'valido hasta', 'vencimiento', 'validez'],
  respondido: ['respondido el', 'respondido', 'fecha de respuesta'],
  comentario: ['comentario', 'comentarios', 'notas'],
};
const ALIAS_PRECIOS = {
  producto: ['producto', 'articulo', 'item', 'descripcion', 'nombre', 'servicio'],
  precio: ['precio', 'precio unitario', 'valor', 'importe', 'precio de venta'],
};
/** Las columnas que se agregan al final si faltan (la primera vez que hay algo para anotar). */
const AGREGABLES = [
  ['numero', 'N°'],
  ['fecha', 'Fecha'],
  ['total', 'Total'],
  ['enviado', 'Enviado el'],
  ['vence', 'Vence'],
  ['respondido', 'Respondido el'],
  ['comentario', 'Comentario'],
];
/** El N° va en el link del presupuesto: solo letras, números, guiones. */
const NUMERO_VALIDO = /^[A-Za-z0-9_-]{1,20}$/;

/** La letra de una columna (0 → A, 26 → AA). */
function letra(i) {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
/** Una celda para values:batchUpdate. `hoja` ya va entre comillas (rangoHoja). */
const celda = (hoja, fila, columna, valor) => ({ range: `${hoja}!${letra(columna)}${fila}`, values: [[valor]] });
/** Lo que escribe alguien de afuera (el cliente, la IA) nunca queda como fórmula. */
const seguro = (t) => (/^[=+\-@]/.test(String(t ?? '')) ? `'${t}` : String(t ?? ''));
const enumerar = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : (xs[0] ?? ''));
/** Una huella corta de un texto (FNV-1a): para notar si un presupuesto cambió. */
function huellaTexto(t) {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * Los presupuestos de la planilla. Las columnas que faltan (salvo Estado,
 * Mail y Detalle) se ubican al final y van en `nuevas`, para escribir su
 * título junto con lo primero que se anote.
 */
function leerPresupuestos(values) {
  const encabezados = values[0] ?? [];
  const col = columnas(encabezados, ALIAS_PRESUPUESTOS);
  const faltan = [['estado', '«Estado»'], ['mail', '«Mail»'], ['detalle', '«Detalle»']].filter(([k]) => col[k] === undefined);
  if (faltan.length) {
    throw new Error(
      `vz: A la planilla de presupuestos le falta ${enumerar(faltan.map(([, t]) => t))}. Usá la planilla modelo o agregá esas columnas.`,
    );
  }
  let siguiente = encabezados.length;
  const nuevas = [];
  for (const [k, titulo] of AGREGABLES) {
    if (col[k] === undefined) {
      col[k] = siguiente++;
      nuevas.push({ columna: col[k], titulo });
    }
  }
  const filas = values.slice(1).map((f, i) => ({
    fila: i + 2,
    numero: texto(f[col.numero]),
    fecha: fechaISO(f[col.fecha]),
    cliente: col.cliente === undefined ? '' : texto(f[col.cliente]),
    mail: texto(f[col.mail]).toLowerCase(),
    detalle: texto(f[col.detalle]),
    total: numero(f[col.total]),
    estado: normalizar(f[col.estado]),
    enviado: fechaISO(f[col.enviado]),
    vence: fechaISO(f[col.vence]),
    respondido: fechaISO(f[col.respondido]) || texto(f[col.respondido]),
    comentario: texto(f[col.comentario]),
  }));
  return { col, nuevas, filas };
}

/** Los precios de la lista: [{ producto, clave, precio }]. */
function leerPrecios(filas) {
  const col = columnas(filas[0] ?? [], ALIAS_PRECIOS);
  if (col.producto === undefined || col.precio === undefined) {
    throw new Error('vz: La lista de precios necesita las columnas «Producto» y «Precio».');
  }
  return filas
    .slice(1)
    .map((f) => ({ producto: texto(f[col.producto]), precio: numero(f[col.precio]) }))
    .filter((p) => p.producto && p.precio !== null)
    .map((p) => ({ ...p, clave: normalizar(p.producto) }));
}

/** La lista de precios leída con «Leer la lista de precios» (la pestaña del link, una que se llame «Precios» o la primera). */
const listaDePrecios = (planilla, gid) => leerPrecios(filasDeGrilla(hojaDeGrilla(planilla, gid, [/precio/, /lista/])));

/**
 * El precio de un producto: el de la lista con el mismo nombre, o el único
 * parecido: un nombre abreviado («Silla» → «Silla de roble») o con una o dos
 * palabras de más («Silla de roble natural»). Una frase entera («Necesito 4
 * sillas y una mano de lustre») no se parece a nada: la arma la IA o vos.
 */
function precioDe(nombre, precios) {
  const clave = normalizar(nombre).replace(/\s+/g, ' ');
  if (!clave) return null;
  const igual = precios.find((p) => p.clave === clave);
  if (igual) return igual;
  const palabras = (t) => t.split(' ').length;
  const parecidos = precios.filter(
    (p) =>
      (clave.length >= 3 && p.clave.includes(clave)) ||
      (clave.includes(p.clave) && palabras(clave) <= palabras(p.clave) + 2),
  );
  return parecidos.length === 1 ? parecidos[0] : null;
}

/**
 * Las líneas del detalle: una por renglón (o separadas por «;»), como
 * «2 x Silla de roble», «Silla de roble x 2» o «Silla de roble» (1).
 * [{ cantidad, producto, precio (o null), subtotal (o null) }].
 */
function leerDetalle(detalle, precios = []) {
  return String(detalle ?? '')
    .split(/\r?\n|;/)
    .map((l) => l.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean)
    .map((l) => {
      let cantidad = 1;
      let producto = l;
      let m = l.match(/^(\d+(?:[.,]\d+)?)\s*(?:x|u\.?|un\.?|unidades?)?\s+(.+)$/i);
      if (m) {
        cantidad = Number(m[1].replace(',', '.'));
        producto = m[2];
      } else if ((m = l.match(/^(.+?)\s+x\s*(\d+(?:[.,]\d+)?)$/i))) {
        producto = m[1];
        cantidad = Number(m[2].replace(',', '.'));
      }
      const lista = precioDe(producto, precios);
      const precio = lista ? lista.precio : null;
      return {
        cantidad,
        producto: lista ? lista.producto : producto.trim(),
        precio,
        subtotal: precio === null ? null : Math.round(precio * cantidad * 100) / 100,
      };
    });
}

/**
 * Las líneas para mostrar y lo que suman con la lista de precios (null si a
 * alguna le falta el precio). Los precios de cada línea se muestran solo si
 * suman el total: si no (un descuento, la lista cambió), manda el total.
 */
function lineasDe(detalle, total, precios) {
  const items = leerDetalle(detalle, precios);
  const suma = items.length && items.every((i) => i.subtotal !== null)
    ? Math.round(items.reduce((s, i) => s + i.subtotal, 0) * 100) / 100
    : null;
  const conPrecios = suma !== null && (total === null || Math.abs(suma - total) < 0.01);
  return {
    items: conPrecios ? items : items.map((i) => ({ ...i, precio: null, subtotal: null })),
    suma,
    sinPrecio: items.filter((i) => i.subtotal === null).map((i) => i.producto),
  };
}

/** «2 x Silla de roble — $ 30.000» para los mails. */
const lineaDeItem = (i) => `${i.cantidad} x ${i.producto}${i.subtotal === null ? '' : ` — ${pesos(i.subtotal)}`}`;
// --- Fin de los presupuestos ---
