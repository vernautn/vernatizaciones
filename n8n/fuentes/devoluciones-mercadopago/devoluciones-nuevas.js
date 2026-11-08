// @incluir planillas
// @incluir mercadopago
// Las devoluciones de los cobros de esta cuenta (las hechas desde el panel y
// las hechas en Mercado Pago), desde la activación. Una clave por devolución
// para avisarte una sola vez y otra para escribirle al cliente una sola vez.
// Llega una página de resultados por item. Si no hay ninguna, termina acá.
const config = $('Datos de la configuración').first().json;
const cuenta = String(config.cuenta ?? '');
const desde = Date.parse($('Armar la búsqueda').first().json.desde);

const nombreDe = (p) =>
  [p.payer?.first_name, p.payer?.last_name].map(texto).filter(Boolean).join(' ') || texto(p.card?.cardholder?.name);
const mailDe = (p) => {
  const m = texto(p.payer?.email);
  return mailValido(m) && !/@testuser\.com$/i.test(m) ? m : '';
};
const cuando = (iso) => {
  const { fecha, hora } = enArgentina(iso);
  return `${fechaTexto(fecha)} ${hora}`;
};
const completar = (plantilla, valores) =>
  String(plantilla ?? '')
    .replace(/\{(\w+)\}/g, (t, k) => (k in valores ? valores[k] : t))
    .replace(/Hola\s*:/, 'Hola:');

const porClave = new Map();
for (const { json } of $input.all()) {
  for (const p of json.results ?? []) {
    if (!p?.id || (cuenta && String(p.collector_id ?? '') !== cuenta)) continue;
    const devuelto = Number(p.transaction_amount_refunded) || 0;
    if (!devuelto && p.status !== 'refunded') continue;
    const lista = (p.refunds ?? []).filter((r) => r?.id && Date.parse(r.date_created) >= desde);
    if (lista.length) {
      for (const r of lista) porClave.set(clave('dev', r.id), { p, monto: Number(r.amount) || 0, fecha: r.date_created, id: String(r.id) });
    } else if (!(p.refunds ?? []).length && Date.parse(p.date_last_updated) >= desde) {
      // Sin el detalle de cada devolución: una por el total devuelto hasta ahora.
      porClave.set(clave('dev', p.id, devuelto || p.transaction_amount), {
        p,
        monto: devuelto || Number(p.transaction_amount) || 0,
        fecha: p.date_last_updated,
        id: `${p.id}-${devuelto}`,
      });
    }
  }
}
if (!porClave.size) return [];

const escribir = config.escribirAlCliente === 'si';
const devoluciones = [...porClave].map(([claveAviso, { p, monto, fecha, id }]) => {
  const cliente = nombreDe(p);
  const para = escribir ? mailDe(p) : '';
  const parcial = p.status === 'approved';
  return {
    clave: claveAviso,
    claveCliente: para ? clave('devcli', id) : '',
    linea:
      `• ${pesos(monto)} a ${cliente || texto(p.payer?.email) || 'un cliente'} (operación ${p.id}, ` +
      `${parcial ? `devolución parcial de un pago de ${pesos(Number(p.transaction_amount) || 0)}` : 'el pago entero'}), el ${cuando(fecha)}`,
    para,
    nombre: cliente || para,
    asunto: `${config.empresa} te devolvió ${pesos(monto)}`,
    texto: completar(config.textoCliente, { cliente, monto: pesos(monto), operacion: String(p.id), empresa: config.empresa }),
  };
});
return [{ json: { devoluciones, ids: devoluciones.flatMap((d) => [d.clave, d.claveCliente].filter(Boolean)).join(',') } }];
