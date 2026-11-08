// @incluir planillas
// Lo que se anota en el Historial: solo si pasó algo (corre cada 15 minutos)
// o si se disparó a mano.
const plan = $('Qué hacer').first().json;
const r = $('Resultado de los envíos').first().json;
const j = $('Juntar los cambios').first().json;
const planilla = $('Anotar en la planilla');
const fallaPlanilla = planilla.isExecuted && planilla.first().json.error
  ? String(planilla.first().json.error.message ?? planilla.first().json.error).slice(0, 200)
  : '';

const lista = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0]);
const partes = [];
if (r.enviados.length) partes.push(`Mandamos ${plural(r.enviados.length, 'presupuesto', 'presupuestos')}: ${lista(r.enviados)}.`);
if (r.reenviados.length) partes.push(`Volvimos a mandar ${lista(r.reenviados)}.`);
if (r.recordados.length) partes.push(`Les recordamos el presupuesto a ${lista(r.recordados)}.`);
if (plan.vencidos.length) partes.push(`${plan.vencidos.length === 1 ? 'Venció' : 'Vencieron'} ${lista(plan.vencidos)}.`);
const los = (xs, uno, varios) => (xs.length > 1 ? varios : uno);
if (plan.armados.length) {
  partes.push(`Calculamos el total con tu lista de precios: ${lista(plan.armados)}. ${los(plan.armados, 'Revisalo', 'Revisalos')} y poné «Enviar».`);
}
if (j.borradoresIA.length) {
  partes.push(`La IA armó el borrador de ${lista(j.borradoresIA)}. ${los(j.borradoresIA, 'Revisalo', 'Revisalos')} y poné «Enviar».`);
}
if (j.borradoresFallidos.length) {
  partes.push(`La IA no pudo armar ${lista(j.borradoresFallidos)}: ${los(j.borradoresFallidos, 'completalo', 'completalos')} a mano.`);
}
if (plan.aRevisar.length) {
  const motivos = plan.aRevisar.slice(0, 5).map((t) => t.replace(/\.$/, ''));
  partes.push(`Para revisar: ${motivos.join('; ')}${plan.aRevisar.length > 5 ? '; …' : ''}.`);
}
if (r.fallidos.length) partes.push(`No pudimos mandar ${lista(r.fallidos)}: lo volvemos a intentar en la próxima vuelta.`);
if (plan.pendientes) partes.push(`${plural(plan.pendientes, 'presupuesto quedó', 'presupuestos quedaron')} para la próxima vuelta.`);
if (r.reparados.length && !partes.length) partes.push(`Anotamos como enviados ${lista(r.reparados)} (ya habían salido).`);
if (fallaPlanilla) {
  partes.push(
    `No pudimos anotarlo en la planilla (${fallaPlanilla}).${r.enviados.length || r.reenviados.length ? ' Los mails ya salieron: en la próxima vuelta lo anotamos sin volver a mandarlos.' : ''}`,
  );
}

const aMano = $('Qué pide la web').first().json.aMano;
const detalle = partes.length ? partes.join(' ') : 'No había presupuestos para mandar, recordar ni vencer.';
return [
  {
    json: {
      resultado: fallaPlanilla || (r.fallidos.length && !r.enviados.length && !r.recordados.length) ? 'error' : 'ok',
      detalle,
      claves: r.claves,
      registrar: partes.length > 0 || aMano,
    },
  },
];
