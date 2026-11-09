// @incluir planillas
// @incluir bajas
// Un mail por cliente con todos los productos que le toca volver a comprar
// (solo los que todavía no se le recordaron, según /api/n8n/nuevos). Cada
// mail lleva las claves de sus productos, para marcarlas si sale. Si ya se
// recordó todo (o los que quedan se dieron de baja), termina acá. Al final,
// el link de baja.
const nuevas = new Set(($('Filtrar los ya recordados').first().json.nuevas ?? []).map(String));
const config = $('Datos de la configuración').first().json;
const lista = $('Qué recordar').first().json.recordatorios.filter((r) => nuevas.has(r.clave));

const porCliente = new Map();
for (const r of lista) porCliente.set(r.mail, [...(porCliente.get(r.mail) ?? []), r]);

const enumerar = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0]);
const completar = (t, valores) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in valores ? valores[k] : m));

return [...porCliente.values()]
  .map((rs) => {
  const nombre = (rs[0].cliente || '').split(/\s+/)[0] || '';
  const valores = { cliente: nombre, producto: enumerar(rs.map((r) => r.producto)), empresa: config.empresa ?? '' };
  return {
    json: {
      para: rs[0].mail,
      nombre: rs[0].cliente || rs[0].mail,
      asunto: completar(config.asunto, valores),
      texto: completar(config.texto, valores).replace(/Hola\s*:/, 'Hola:').replace(/Hola ,/, 'Hola,'),
      claves: rs.map((r) => r.clave),
      productos: rs.map((r) => r.producto),
    },
  };
  })
  .map((i) => conBaja(i.json))
  .filter(Boolean)
  .map((json) => ({ json }));
