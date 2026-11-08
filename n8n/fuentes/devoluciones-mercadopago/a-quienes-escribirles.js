// Lo que todavía no se avisó (según /api/n8n/nuevos): el aviso para vos y
// los mails a los clientes (con el armado de n8n/fuentes/mails-a-clientes).
// Si ya estaba todo avisado, termina acá.
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const { devoluciones } = $('Devoluciones nuevas').first().json;
const config = $('Datos de la configuración').first().json;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const paraVos = devoluciones.filter((d) => nuevas.has(d.clave));
const candidatos = devoluciones
  .filter((d) => d.claveCliente && nuevas.has(d.claveCliente))
  .map((d) => ({ clave: d.claveCliente, para: d.para, asunto: d.asunto, texto: d.texto, nombre: d.nombre }));
if (!paraVos.length && !candidatos.length) return [];

const aviso = paraVos.length
  ? {
      asunto: `${plural(paraVos.length, 'devolución', 'devoluciones')} en Mercado Pago`,
      texto: [
        'Hola:',
        '',
        `Estas devoluciones salieron de la cuenta de Mercado Pago de ${config.empresa}:`,
        '',
        ...paraVos.map((d) => d.linea),
        '',
        config.escribirAlCliente === 'si'
          ? 'A los clientes con mail les avisamos que les devolviste la plata.'
          : 'Si querés que les avisemos a los clientes, activalo en la configuración de la automatización.',
      ].join('\n'),
    }
  : null;

return [{
  json: {
    aviso,
    clavesAviso: paraVos.map((d) => d.clave).join(','),
    cantidad: paraVos.length,
    candidatos,
    ids: candidatos.map((c) => c.clave).join(','),
  },
}];
