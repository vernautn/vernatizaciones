// @incluir planillas
// @incluir ventas
// A quién recordarle que vuelva a comprar: para cada cliente con mail y cada
// producto, el ciclo es el que configuraste para ese producto («Producto:
// días») o el que se aprende de las compras: lo que ese cliente suele tardar
// en volver a comprarlo (con 2 compras o más) o, si no, lo que tardan los
// demás clientes (la mediana, con 2 clientes o más). Se le recuerda desde unos
// días antes de que se cumpla hasta dos semanas después (más tarde ya es un
// cliente que dejó de comprar), una sola vez por compra (la clave lleva la
// fecha de la última).
const config = $('Datos de la configuración').first().json;
const ventas = leerVentas($input.first().json.values ?? [], { conProducto: true });
const hoy = hoyISO();
const antes = Math.min(Math.max(Number(config.diasAntes) || 0, 0), 14);
const acotar = (n) => Math.min(365, Math.max(7, Math.round(n)));

// Los ciclos que configuraste: una línea por producto, «Producto: días».
const fijos = String(config.ciclos ?? '')
  .split(/\r?\n/)
  .map((l) => l.match(/^\s*(.+?)\s*[:=]\s*(\d{1,3})\s*(dias|días|d)?\s*$/i))
  .filter(Boolean)
  .map((m) => ({ clave: normalizar(m[1]), dias: Number(m[2]) }))
  .filter((f) => f.clave && f.dias > 0);
const cicloFijo = (claveProducto) => fijos.find((f) => claveProducto.includes(f.clave) || f.clave.includes(claveProducto))?.dias;

// Las compras de cada cliente (con mail) de cada producto, en días distintos.
const compras = new Map();
for (const v of ventas) {
  if (!v.mail || !v.claveProducto) continue;
  const k = `${v.mail}|${v.claveProducto}`;
  const c = compras.get(k) ?? { mail: v.mail, cliente: v.cliente, producto: v.producto, claveProducto: v.claveProducto, fechas: new Set() };
  c.fechas.add(v.fecha);
  if (v.fecha >= [...c.fechas].sort().at(-1)) c.cliente = v.cliente || c.cliente;
  compras.set(k, c);
}
const intervalo = (fechas) => {
  const f = [...fechas].sort();
  return f.length >= 2 ? diasEntre(f[0], f[f.length - 1]) / (f.length - 1) : null;
};
// Lo que suelen tardar los clientes en volver a comprar cada producto (mediana).
const porProducto = new Map();
for (const c of compras.values()) {
  const i = intervalo(c.fechas);
  if (i !== null && i > 0) porProducto.set(c.claveProducto, [...(porProducto.get(c.claveProducto) ?? []), i]);
}
const mediana = (lista) => {
  const s = [...lista].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

const recordatorios = [];
for (const c of compras.values()) {
  const propio = intervalo(c.fechas);
  const otros = porProducto.get(c.claveProducto) ?? [];
  const ciclo =
    cicloFijo(c.claveProducto) ?? (propio !== null && propio > 0 ? acotar(propio) : otros.length >= 2 ? acotar(mediana(otros)) : null);
  if (!ciclo) continue;
  const ultima = [...c.fechas].sort().at(-1);
  const toca = sumarDias(ultima, ciclo);
  if (hoy < sumarDias(toca, -antes) || diasEntre(toca, hoy) > 14) continue;
  recordatorios.push({
    clave: clave('recompra', c.mail, c.claveProducto, ultima),
    mail: c.mail,
    cliente: c.cliente,
    producto: c.producto,
    ultima,
    ciclo,
  });
}

return [{ json: { recordatorios, ids: recordatorios.map((r) => r.clave).join(','), clientes: new Set(ventas.map((v) => v.id)).size } }];
