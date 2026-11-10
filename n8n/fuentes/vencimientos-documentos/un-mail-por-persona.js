// @incluir planillas
// Un mail por persona con lo que todavía no le avisamos (cada aviso sale una
// vez por persona). A la empresa, todo junto; a cada persona, lo suyo.
const { avisos } = $('Qué vence').first().json;
const nuevas = new Set($input.first().json.nuevas ?? []);
const config = $('Datos de la configuración').first().json;
const empresa = config.empresa ?? '';

const mails = [];
for (const a of avisos) {
  const items = a.items.filter((i) => nuevas.has(i.clave));
  if (items.length === 0) continue;
  const vencidos = items.filter((i) => i.vencido);
  const proximos = items.filter((i) => !i.vencido);
  const partes = [];
  if (proximos.length) partes.push(`${a.esLaEmpresa ? 'Lo que viene' : 'Para tener en cuenta'}:\n${proximos.map((i) => i.linea).join('\n')}`);
  if (vencidos.length) partes.push(`Vencidos:\n${vencidos.map((i) => i.linea).join('\n')}`);
  const nombre = a.esLaEmpresa ? '' : (items.find((i) => i.nombre)?.nombre ?? '').split(/\s+/)[0];
  const cierre = a.esLaEmpresa
    ? 'Cuando renueves uno, cambiá la fecha de «Vence» en la planilla (o poné «Renovado» en «Estado») y dejamos de avisar.'
    : `Te lo recordamos desde ${empresa || 'la empresa'}. Si ya está resuelto, avisales para que lo actualicen.`;
  const hoy = items.filter((i) => i.hoy).length;
  mails.push({
    json: {
      para: a.mail,
      asunto:
        vencidos.length && !proximos.length
          ? `Documentos vencidos: ${vencidos.length}`
          : hoy
            ? `Hoy: ${plural(hoy, 'vencimiento o capacitación', 'vencimientos o capacitaciones')}`
            : `Vencimientos y capacitaciones: ${plural(items.length, 'recordatorio', 'recordatorios')}`,
      texto: `Hola${nombre ? ` ${nombre}` : ''}:\n\n${partes.join('\n\n')}\n\n${cierre}${empresa ? `\n\n${empresa}` : ''}`,
      claves: items.map((i) => i.clave).join(','),
      cantidad: items.length,
      esLaEmpresa: a.esLaEmpresa,
    },
  });
}
return mails.length ? mails : [{ json: { nada: true } }];
