// @incluir planillas
// @incluir celdas
// @incluir gastos
// @incluir comprobantes
// @incluir pagos
// Un mail por persona, con su link personal (lo firma la web). Si la persona
// ya recibió el aviso hoy, no se repite; las «aprobadas en la planilla» ya
// avisadas tampoco.
const { hoy, facturas, personas } = $('Qué avisar').first().json;
const nuevas = new Set($('Filtrar los ya avisados').first().json.nuevas ?? []);
const links = $input.first().json.links ?? {};
const config = $('Datos de la configuración').first().json;
const diasAntes = Math.min(60, Math.max(0, Math.round(Number(config.diasAntes) || 7)));
const total = (claves) => pesos(claves.reduce((s, c) => s + facturas[c].monto, 0));
const lineas = (claves) => claves.map((c) => lineaDePago(facturas[c], hoy)).join('\n');

const mails = [];
for (const p of personas) {
  if (!nuevas.has(p.claveDelDia) || !links[p.mail]) continue;
  const aMano = p.aMano.filter((x) => nuevas.has(x.aviso));
  if (!p.porAprobar.length && !aMano.length && !p.porPagar.length) continue;
  const partes = [];
  if (p.porAprobar.length) {
    partes.push(`${p.porAprobar.length === 1 ? 'Tenés 1 factura para aprobar' : `Tenés ${p.porAprobar.length} facturas para aprobar`} (${total(p.porAprobar)}):\n${lineas(p.porAprobar)}`);
  }
  if (aMano.length) {
    partes.push(`Ojo: ${aMano.length === 1 ? 'esta figura' : 'estas figuran'} «Aprobada» en la planilla, pero nadie la${aMano.length === 1 ? '' : 's'} aprobó desde el link. Revisá que esté bien:\n${lineas(aMano.map((x) => x.clave))}`);
  }
  if (p.porPagar.length) {
    partes.push(`${p.porPagar.length === 1 ? '1 factura para pagar' : `${p.porPagar.length} facturas para pagar`} en los próximos ${plural(diasAntes, 'día', 'días')} o ya vencidas (${total(p.porPagar)}), aprobadas o que no necesitan aprobación:\n${lineas(p.porPagar)}`);
  }
  const queHacer =
    p.rol === 'a' ? 'Aprobalas o rechazalas acá' : p.rol === 'p' ? 'Cuando pagues una, anotalo acá' : 'Aprobalas, rechazalas o anotá los pagos acá';
  const asunto = [
    p.porAprobar.length && `${plural(p.porAprobar.length, 'factura', 'facturas')} para aprobar`,
    p.porPagar.length && `${plural(p.porPagar.length, 'factura', 'facturas')} para pagar`,
    !p.porAprobar.length && !p.porPagar.length && `${plural(aMano.length, 'factura aprobada', 'facturas aprobadas')} en la planilla`,
  ]
    .filter(Boolean)
    .join(' y ');
  mails.push({
    json: {
      para: p.mail,
      asunto: `Pagos a proveedores: ${asunto}`,
      texto: `Hola:\n\n${partes.join('\n\n')}\n\n${queHacer} (el link es personal y sirve por dos semanas):\n${links[p.mail]}\n\nDesde ahí no se paga nada: queda anotado en la planilla de gastos lo que decidís o lo que ya pagaste.${config.empresa ? `\n\n${config.empresa}` : ''}`,
      claves: [p.claveDelDia, ...aMano.map((x) => x.aviso)].join(','),
      cantidad: p.porAprobar.length + p.porPagar.length + aMano.length,
    },
  });
}
return mails.length ? mails : [{ json: { nada: true } }];
