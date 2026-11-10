// Qué pide la web, si lo pide (la página del link de los avisos): «ver» las
// facturas, «aprobar» o «rechazar» una (quien aprueba) o «pagar» (quien paga
// anota el pago). El webhook solo acepta pedidos con el secreto de la web (lo
// controla n8n con la credencial «vernatizaciones · llamadas de la web»), y la
// web ya comprobó quién es la persona y qué puede hacer. Si no corrió por la
// web (horario) o la dispararon sin pedido (Probar ahora), sigue con los avisos.
const web = $('Ejecutar ahora');
if (!web.isExecuted) return [{ json: { accion: '', aMano: false } }];

const body = web.first().json.body ?? {};
const accion = ['ver', 'aprobar', 'rechazar', 'pagar'].includes(body.accion) ? body.accion : '';
const linea = (v, maximo) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, maximo);
const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(body.fecha ?? '')) ? String(body.fecha) : '';
const quien = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.quien ?? '')) ? String(body.quien).toLowerCase() : '';
const pedido = {
  accion,
  aMano: true,
  clave: /^\d{1,6}-[0-9a-f]{8}$/.test(String(body.clave ?? '')) ? String(body.clave) : '',
  quien,
  motivo: linea(body.motivo, 300),
  fecha,
  medio: linea(body.medio, 60),
  operacion: linea(body.operacion, 60),
};
// Un pedido incompleto no hace nada (la web nunca lo manda así).
if (accion !== 'ver' && accion !== '' && (!pedido.clave || !quien || (accion === 'pagar' && !fecha) || (accion === 'rechazar' && !pedido.motivo))) {
  pedido.accion = 'invalido';
}
return [{ json: pedido }];
