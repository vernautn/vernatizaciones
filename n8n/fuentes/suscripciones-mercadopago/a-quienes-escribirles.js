// Lo que todavía no se avisó (según /api/n8n/nuevos): el aviso para vos y
// los mails a los suscriptores con cobros rechazados (con el armado de
// n8n/fuentes/mails-a-clientes). Si ya estaba todo avisado, termina acá.
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const { novedades } = $('Novedades').first().json;
const config = $('Datos de la configuración').first().json;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const paraVos = novedades.filter((n) => nuevas.has(n.clave));
const candidatos = novedades
  .filter((n) => n.claveCliente && nuevas.has(n.claveCliente))
  .map((n) => ({ clave: n.claveCliente, para: n.para, asunto: n.asunto, texto: n.texto, nombre: n.nombre }));
if (!paraVos.length && !candidatos.length) return [];

const de = (tipo) => paraVos.filter((n) => n.tipo === tipo);
let aviso = null;
if (paraVos.length) {
  const lineas = ['Hola:', '', `Novedades de las suscripciones de Mercado Pago de ${config.empresa}:`, ''];
  for (const [titulo, lista] of [
    ['Cobros que no se pudieron hacer:', de('cobro')],
    ['Bajas:', de('baja')],
    ['Pausas:', de('pausa')],
    ['Altas:', de('alta')],
  ]) {
    if (lista.length) lineas.push(titulo, ...lista.map((n) => n.linea), '');
  }
  if (de('cobro').length) {
    lineas.push(
      config.escribirAlCliente === 'si'
        ? 'A los suscriptores con cobros rechazados les escribimos para que revisen su medio de pago.'
        : 'Si querés que les escribamos a los suscriptores con cobros rechazados, activalo en la configuración.',
    );
  }
  const partes = [
    de('cobro').length && plural(de('cobro').length, 'cobro rechazado', 'cobros rechazados'),
    de('baja').length && plural(de('baja').length, 'baja', 'bajas'),
    de('pausa').length && plural(de('pausa').length, 'pausa', 'pausas'),
    de('alta').length && plural(de('alta').length, 'alta', 'altas'),
  ].filter(Boolean);
  const enTexto = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0];
  aviso = { asunto: `Suscripciones: ${enTexto}`, texto: lineas.join('\n').trim(), resumen: enTexto };
}

return [{
  json: {
    aviso,
    clavesAviso: paraVos.map((n) => n.clave).join(','),
    candidatos,
    ids: candidatos.map((c) => c.clave).join(','),
  },
}];
