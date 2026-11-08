// @incluir planillas
// @incluir celdas
// @incluir mercadopago
// Lo que encontramos en Mercado Pago de cada link que espera el pago (los
// items vienen en el mismo orden que los pedidos):
// - Un pago aprobado con su referencia: «Pagado», cuándo y el N° de operación.
// - Un pago en proceso (por ejemplo, en efectivo sin acreditar): se espera.
// - Ninguno: pasado «Vence», «Vencido»; si no, recordatorio (una sola vez).
// Si la búsqueda falla, se reintenta en la vuelta siguiente.
const plan = $('Qué hacer').first().json;
const config = $('Datos de la configuración').first().json;
const hoja = plan.hoja;
const col = plan.columnas;
const hoy = hoyISO();
const diasRecordatorio = Math.min(30, Math.max(0, Math.round(Number(config.diasRecordatorio) || 0)));
const cambios = [];
const pagados = [];
const vencidos = [];
const recordatorios = [];
let sinRevisar = 0;
if ($('Buscar el pago').isExecuted) {
  const porRef = new Map(plan.esperando.map((e) => [e.ref, e]));
  $('Buscar el pago').all().forEach((item, i) => {
    const e = porRef.get($('Un pedido por cobro').all()[i].json.ref);
    if (!e) return;
    const r = item.json ?? {};
    const error = r.error ? String(r.error.message ?? r.error) : '';
    if (/needs to be reconnected/i.test(error)) throw new Error(error);
    if (error || !Array.isArray(r.results)) return void sinRevisar++;
    const deEste = r.results.filter((p) => String(p.external_reference ?? '') === e.ref);
    const anotar = (campo, valor) => cambios.push(celda(hoja, e.fila, col[campo], valor));
    const quien = `fila ${e.fila}${e.cliente ? ` (${e.cliente}, ${pesos(e.monto ?? 0)})` : ''}`;
    const aprobado = deEste.find((p) => p.status === 'approved');
    if (aprobado) {
      const { fecha, hora } = enArgentina(aprobado.date_approved ?? aprobado.date_created);
      anotar('estado', 'Pagado');
      anotar('pagado', `${fecha} ${hora}`);
      anotar('operacion', `'${aprobado.id}`);
      pagados.push(quien);
    } else if (deEste.some((p) => ['pending', 'in_process', 'authorized'].includes(p.status))) {
      // Pagó con un medio que todavía no se acreditó: no se vence ni se recuerda.
    } else if (e.vence && e.vence < hoy) {
      anotar('estado', 'Vencido');
      vencidos.push(quien);
    } else if (diasRecordatorio > 0 && e.mail && e.link && e.creado && diasEntre(e.creado, hoy) >= diasRecordatorio) {
      recordatorios.push({ ref: e.ref, cliente: e.cliente, mail: e.mail, concepto: e.concepto, monto: e.monto, link: e.link, vence: e.vence });
    }
  });
}
return [{ json: { cambios, pagados, vencidos, recordatorios, sinRevisar } }];
