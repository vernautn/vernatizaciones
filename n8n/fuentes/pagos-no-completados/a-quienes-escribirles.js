// Lo que todavía no se avisó (según /api/n8n/nuevos): el aviso para vos con
// los pagos nuevos y los mails a los clientes que corresponden (con el armado
// de n8n/fuentes/mails-a-clientes). Si ya estaba todo avisado, termina acá.
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const { avisos } = $('Pagos no completados').first().json;
const config = $('Datos de la configuración').first().json;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const paraVos = avisos.filter((a) => nuevas.has(a.clave));
const candidatos = avisos
  .filter((a) => a.claveCliente && nuevas.has(a.claveCliente))
  .map((a) => ({ clave: a.claveCliente, para: a.para, asunto: a.asunto, texto: a.texto, nombre: a.nombre }));
if (!paraVos.length && !candidatos.length) return [];

const rechazados = paraVos.filter((a) => a.tipo === 'rechazado');
const pendientes = paraVos.filter((a) => a.tipo === 'pendiente');
let aviso = null;
if (paraVos.length) {
  const partes = [];
  if (rechazados.length) partes.push(plural(rechazados.length, 'pago rechazado', 'pagos rechazados'));
  if (pendientes.length) partes.push(plural(pendientes.length, 'pago pendiente', 'pagos pendientes'));
  const lineas = ['Hola:', '', `Estos pagos de Mercado Pago a ${config.empresa} no se completaron:`, ''];
  if (rechazados.length) lineas.push('Rechazados (y el cliente no volvió a pagar):', ...rechazados.map((a) => a.linea), '');
  if (pendientes.length) lineas.push('Pendientes (efectivo o transferencia sin pagar, o en revisión):', ...pendientes.map((a) => a.linea), '');
  lineas.push(
    config.escribirAlCliente === 'si'
      ? 'A los que tienen mail les escribimos para que puedan completarlo (salvo los rechazados por seguridad). Los pendientes reciben un recordatorio el día antes de que venzan.'
      : 'Si querés que les escribamos a los clientes para que lo completen, activalo en la configuración de la automatización.',
  );
  aviso = { asunto: `${partes.join(' y ')} en Mercado Pago`, texto: lineas.join('\n') };
}

return [{
  json: {
    aviso,
    clavesAviso: paraVos.map((a) => a.clave).join(','),
    rechazados: rechazados.length,
    pendientes: pendientes.length,
    candidatos,
    ids: candidatos.map((c) => c.clave).join(','),
  },
}];
