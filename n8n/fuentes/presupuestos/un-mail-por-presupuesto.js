// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir presupuestos
// Un mail por presupuesto para mandar o recordar, con su link propio (lo
// firma la web: /api/n8n/presupuestos). Los que ya salieron en otra vuelta
// (su clave ya está vista) no se mandan de nuevo: solo se anotan en la
// planilla. Si no queda ninguno, sale un item «nada» (el IF lo saltea).
const config = $('Datos de la configuración').first().json;
const plan = $('Qué hacer').first().json;
const nuevas = new Set(($('Filtrar los ya enviados').first().json.nuevas ?? []).map(String));
const links = $('Pedir los links').first().json.links ?? {};
const completar = (t, valores) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in valores ? valores[k] : m));
const nombreDe = (p) => (p.cliente || '').split(/\s+/)[0] || '';

function valores(p) {
  const link = links[p.numero];
  if (!link) throw new Error(`No se pudo armar el link del presupuesto N° ${p.numero}.`);
  return {
    cliente: nombreDe(p),
    numero: p.numero,
    detalle: p.items.map(lineaDeItem).join('\n'),
    total: p.total === null || p.total === undefined ? 'a confirmar' : pesos(p.total),
    vence: p.vence ? fechaTexto(p.vence) : '',
    link,
    empresa: config.empresa ?? '',
  };
}
const prolijo = (t) => t.replace(/Hola\s*:/, 'Hola:').replace(/Hola ,/, 'Hola,');

const mails = [];
for (const p of plan.envios) {
  if (!nuevas.has(p.clave)) continue;
  const v = valores(p);
  let textoMail = completar(config.texto, v);
  // El link es lo que permite aceptarlo: si el mensaje no lo tiene, va al final.
  if (!String(config.texto ?? '').includes('{link}')) textoMail += `\n\nMiralo y respondé acá: ${v.link}`;
  mails.push({
    tipo: 'envio',
    para: p.mail,
    asunto: completar(config.asunto, v),
    texto: prolijo(textoMail),
    clave: p.clave,
    numero: p.numero,
  });
}
for (const p of plan.recordatorios) {
  if (!nuevas.has(p.clave)) continue;
  const v = valores(p);
  const empresa = v.empresa ? ` de ${v.empresa}` : '';
  mails.push({
    tipo: 'recordatorio',
    para: p.mail,
    asunto: `Recordatorio: presupuesto N° ${p.numero}${empresa}`,
    texto: prolijo(
      `Hola ${v.cliente}:\n\nTe recordamos el presupuesto N° ${p.numero} que te mandamos${v.total === 'a confirmar' ? '' : `, por ${v.total}`}` +
        `${v.vence ? ` (válido hasta el ${v.vence})` : ''}. Lo podés ver y responder acá:\n${v.link}\n\n` +
        `Si tenés alguna duda, respondé este mail.\n\n${v.empresa}`.trimEnd(),
    ),
    clave: p.clave,
    numero: p.numero,
  });
}
return mails.length ? mails.map((json) => ({ json })) : [{ json: { nada: true } }];
