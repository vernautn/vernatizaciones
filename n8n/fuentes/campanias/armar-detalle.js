// @incluir planillas
// Lo que se anota en el Historial: solo si pasó algo (corre cada 15 minutos)
// o si se disparó a mano.
const plan = $('Qué hacer').first().json;
const j = $('Juntar los cambios').first().json;
const planilla = $('Anotar en la planilla');
const fallaPlanilla = planilla.isExecuted && planilla.first().json.error
  ? String(planilla.first().json.error.message ?? planilla.first().json.error).slice(0, 200)
  : '';
const lista = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0]);

const partes = [];
if (j.campania) {
  const c = j.campania;
  if (c.salieron || c.deBaja) {
    partes.push(
      `Campaña ${c.quien}: ${c.salieron === 1 ? 'salió 1 mail' : `salieron ${c.salieron} mails`}` +
        `${c.deBaja ? ` (${plural(c.deBaja, 'persona se había dado de baja', 'personas se habían dado de baja')}: no le escribimos)` : ''}` +
        (c.quedan ? `; faltan ${c.quedan} de ${c.total}.` : `; terminó (${plural(c.total, 'cliente', 'clientes')}).`),
    );
  } else if (c.quedan) {
    partes.push(`Campaña ${c.quien}: faltan ${c.quedan} de ${c.total} (hoy ya llegó al tope del día).`);
  }
  if (c.fallaron) partes.push(`No pudimos mandar ${plural(c.fallaron, 'mail', 'mails')}: los volvemos a intentar.`);
}
if (j.pruebas.length) partes.push(`Te mandamos la prueba de ${lista(j.pruebas)}.`);
if (j.borradores.length) partes.push(`La IA armó ${lista(j.borradores)}: quedaron en «Revisar».`);
if (j.borradoresFallidos.length) partes.push(`La IA no pudo armar ${lista(j.borradoresFallidos)}.`);
if (plan.enCola.length) partes.push(`En cola: ${lista(plan.enCola)} (las campañas salen de a una).`);
if (plan.desconocidos.length) partes.push(`Estados que no conocemos (no hicimos nada): ${plan.desconocidos.map((d) => `«${d}»`).join(', ')}.`);
if (plan.sinClientes) partes.push('No encontramos la lista de clientes.');
if (fallaPlanilla) partes.push(`No pudimos anotarlo en la planilla (${fallaPlanilla}): los mails que salieron no se repiten.`);

const hubo = j.campania?.salieron || j.campania?.deBaja || j.pruebas.length || j.borradores.length || j.borradoresFallidos.length || j.fallidos;
const aMano = $('Ejecutar ahora').isExecuted;
return [
  {
    json: {
      resultado: fallaPlanilla || (j.fallidos && !j.campania?.salieron) || j.borradoresFallidos.length ? 'error' : 'ok',
      detalle: partes.length ? partes.join(' ') : 'No había campañas para enviar, probar ni armar.',
      claves: j.claves,
      registrar: Boolean(hubo) || Boolean(fallaPlanilla) || aMano,
    },
  },
];
