// Qué pide la web, si lo pide: «ver» un pago o «devolver» (con el monto y el
// id del pedido, que va como clave de idempotencia a Mercado Pago). El
// webhook solo acepta pedidos con el secreto de la web (lo controla n8n con
// la credencial «vernatizaciones · llamadas de la web»). Si no corrió por la
// web (horario) o la dispararon sin pedido (Probar ahora), sigue con el
// seguimiento de las devoluciones.
const web = $('Ejecutar ahora');
if (!web.isExecuted) return [{ json: { accion: '', aMano: false } }];

const body = web.first().json.body ?? {};
const accion = ['ver', 'devolver'].includes(body.accion) ? body.accion : '';
const pago = /^\d{1,20}$/.test(String(body.pago ?? '')) ? String(body.pago) : '';
const monto = Math.round(Number(body.monto) * 100) / 100;
const clave = /^[0-9a-f-]{36}$/i.test(String(body.clave ?? '')) ? String(body.clave) : '';
return [{ json: { accion, aMano: true, pago, monto: Number.isFinite(monto) ? monto : 0, clave } }];
