// @incluir planillas
// Lo que todavía no se avisó (según /api/n8n/nuevos): el aviso para vos con
// las recomendaciones que se convirtieron en venta (y el beneficio que le
// corresponde a cada uno), y, si elegiste, un mail de agradecimiento a quien
// recomendó (con el armado de n8n/fuentes/mails-a-clientes). Si ya estaba
// todo avisado, termina acá.
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const { nuevos, ranking } = $('Buscar los referidos').first().json;
const config = $('Datos de la configuración').first().json;
const completar = (t, valores) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in valores ? valores[k] : m));
const primerNombre = (n) => String(n ?? '').split(/[\s@]+/)[0] || '';

const paraVos = nuevos.filter((c) => nuevas.has(c.clave));
const candidatos =
  config.escribirAlReferidor === 'si'
    ? nuevos
        .filter((c) => c.claveGracias && nuevas.has(c.claveGracias))
        .map((c) => {
          const valores = {
            referidor: primerNombre(c.referidor.nombre),
            referido: primerNombre(c.referido.nombre),
            beneficio: config.beneficio ?? '',
            empresa: config.empresa ?? '',
          };
          return {
            clave: c.claveGracias,
            para: c.referidor.mail,
            nombre: c.referidor.nombre,
            asunto: completar(config.asunto, valores),
            texto: completar(config.texto, valores).replace(/Hola\s*:/, 'Hola:').replace(/Hola ,/, 'Hola,'),
          };
        })
    : [];
if (!paraVos.length && !candidatos.length) return [];

let aviso = null;
if (paraVos.length) {
  const linea = (c) =>
    `- ${c.referidor.nombre} recomendó a ${c.referido.nombre}, que compró el ${fechaTexto(c.compro)}${c.total ? ` (${pesos(c.total)} hasta hoy)` : ''}.`;
  const sinMail = paraVos.filter((c) => !c.referidor.mail).map((c) => c.referidor.nombre);
  const lineas = [
    'Hola:',
    '',
    `${plural(paraVos.length, 'cliente nuevo llegó', 'clientes nuevos llegaron')} recomendados y ya compraron:`,
    '',
    ...paraVos.map(linea),
    '',
    config.beneficio ? `A cada uno de los que recomendaron le corresponde ${config.beneficio}.` : '',
    config.escribirAlReferidor === 'si'
      ? `Les escribimos para agradecerles${sinMail.length ? ` (salvo a ${[...new Set(sinMail)].join(', ')}: no tenemos su mail)` : ''}.`
      : 'Si querés que les escribamos para agradecerles, activalo en la configuración de la automatización.',
  ];
  if (ranking.length > 1) {
    lineas.push('', 'Los que más te recomendaron en el último año:', ...ranking.slice(0, 5).map((r, i) => `${i + 1}. ${r.nombre}: ${plural(r.clientes, 'cliente', 'clientes')}${r.total ? ` (${pesos(r.total)} en compras)` : ''}`));
  }
  aviso = {
    asunto: paraVos.length === 1
      ? `${paraVos[0].referidor.nombre} te recomendó a un cliente nuevo`
      : `${paraVos.length} clientes nuevos llegaron recomendados`,
    texto: lineas.filter((l, i, xs) => !(l === '' && xs[i - 1] === '')).join('\n'),
  };
}

return [
  {
    json: {
      aviso,
      clavesAviso: paraVos.map((c) => c.clave).join(','),
      recomendaciones: paraVos.map((c) => `${c.referidor.nombre} → ${c.referido.nombre}`),
      candidatos,
      ids: candidatos.map((c) => c.clave).join(','),
    },
  },
];
