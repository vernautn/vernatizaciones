// Qué pide la web, si lo pide: «ver» un presupuesto (la página del link que
// le llega al cliente) o «responder» (aceptarlo o rechazarlo, con un
// comentario). El webhook solo acepta pedidos con el secreto de la web (lo
// controla n8n con la credencial «vernatizaciones · llamadas de la web»). Si
// no corrió por la web (horario) o la dispararon sin pedido (Probar ahora),
// sigue con la vuelta de siempre: mandar, recordar y vencer presupuestos.
const web = $('Ejecutar ahora');
if (!web.isExecuted) return [{ json: { accion: '', aMano: false } }];

const body = web.first().json.body ?? {};
const accion = ['ver', 'responder'].includes(body.accion) ? body.accion : '';
const numero = /^[A-Za-z0-9_-]{1,20}$/.test(String(body.numero ?? '')) ? String(body.numero) : '';
const respuesta = ['aceptar', 'rechazar'].includes(body.respuesta) ? body.respuesta : '';
const comentario = String(body.comentario ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
return [{ json: { accion, aMano: true, numero, respuesta, comentario } }];
