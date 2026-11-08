// @incluir planillas
// Los mails para los clientes (con el armado de n8n/fuentes/mails-a-clientes,
// que descarta los ya mandados): el link de pago a cada cliente con mail
// (también los que esperan el pago y todavía no lo recibieron, por si el mail
// falló en otra vuelta) y un recordatorio a los que no pagaron. Si la
// planilla no se pudo anotar, no sale ningún mail (en la vuelta siguiente se
// vuelve a crear el link: así nadie recibe un link que no quedó anotado).
const config = $('Datos de la configuración').first().json;
const plan = $('Qué hacer').first().json;
const { creados } = $('Links creados').first().json;
const { recordatorios } = $('Pagos encontrados').first().json;
const planilla = $('Anotar en la planilla');
const fallo = planilla.isExecuted && Boolean(planilla.first().json.error);
if (fallo) return [{ json: { candidatos: [], ids: '' } }];

const completar = (t, valores) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in valores ? valores[k] : m));
const prolijo = (t) => t.replace(/Hola\s*:/, 'Hola:').replace(/Hola ,/, 'Hola,');
const valores = (c) => ({
  cliente: (c.cliente || '').split(/\s+/)[0] || '',
  concepto: c.concepto,
  monto: c.monto === null || c.monto === undefined ? '' : pesos(c.monto),
  link: c.link,
  vence: c.vence ? fechaTexto(c.vence) : '',
  empresa: config.empresa ?? '',
});

const candidatos = [];
// El link: los recién creados y los nuestros que esperan el pago (ya mandados, los filtra /api/n8n/nuevos).
const conLink = [
  ...creados,
  ...plan.esperando.filter((e) => e.ref.startsWith('vzl-') && /^https:\/\//.test(e.link)),
];
for (const c of conLink) {
  if (!c.mail) continue;
  const v = valores(c);
  let textoMail = completar(config.texto, v);
  if (!String(config.texto ?? '').includes('{link}')) textoMail += `\n\nPagá desde acá: ${c.link}`;
  candidatos.push({ clave: clave('link', c.ref), para: c.mail, nombre: c.cliente || c.mail, asunto: completar(config.asunto, v), texto: prolijo(textoMail) });
}
for (const r of recordatorios) {
  const v = valores(r);
  candidatos.push({
    clave: clave('link-rec', r.ref),
    para: r.mail,
    nombre: r.cliente || r.mail,
    asunto: `Recordatorio: tu link de pago${v.empresa ? ` de ${v.empresa}` : ''}`,
    texto: prolijo(
      `Hola ${v.cliente}:\n\nTe recordamos que tenés pendiente el pago de ${v.concepto}${v.monto ? ` (${v.monto})` : ''}` +
        `${v.vence ? `, que vence el ${v.vence}` : ''}. Podés pagarlo con Mercado Pago desde acá:\n${r.link}\n\n` +
        `Si ya lo pagaste, no tenés que hacer nada. Cualquier duda, respondé este mail.\n\n${v.empresa}`.trimEnd(),
    ),
  });
}
// El mismo mail puede aparecer dos veces (recién creado y esperando): una sola.
const unicos = [...new Map(candidatos.map((c) => [c.clave, c])).values()];
return [{ json: { candidatos: unicos, ids: unicos.map((c) => c.clave).join(',') } }];
