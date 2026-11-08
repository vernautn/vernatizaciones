// @incluir planillas
// Lo que se anota en el Historial: solo si pasó algo (corre cada 30 minutos)
// o si se disparó a mano. Las claves son las de los mails que salieron.
const plan = $('Qué hacer').first().json;
const r = $('Resultado de los envíos').first().json;
const { conBorradores } = $('Juntar los cambios').first().json;
const planilla = $('Anotar en la planilla');
const fallaPlanilla = planilla.isExecuted && planilla.first().json.error
  ? String(planilla.first().json.error.message ?? planilla.first().json.error).slice(0, 200)
  : '';
const lista = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0]);

const partes = [];
if (conBorradores) {
  partes.push(`Armamos ${plural(plan.borradores.length, 'borrador', 'borradores')} para revisar: ${lista(plan.borradores.map((b) => `N° ${b.numero} (${b.proveedor})`))}.`);
}
const ordenes = r.enviados.filter((m) => m.estado === 'enviada');
const atrasadas = r.enviados.filter((m) => m.estado === 'atrasada');
if (ordenes.length) partes.push(`Mandamos ${ordenes.length === 1 ? 'la orden' : 'las órdenes'} ${lista(ordenes.map((m) => m.quien))}.`);
if (atrasadas.length) partes.push(`Te avisamos que ${atrasadas.length === 1 ? 'está atrasada la orden' : 'están atrasadas las órdenes'} ${lista(atrasadas.map((m) => `N° ${m.numero}`))}.`);
if (plan.aRevisar.length) partes.push(`Para revisar: ${plan.aRevisar.join('; ')}.`);
if (r.fallidos.length) partes.push(`No pudimos mandar ${plural(r.fallidos.length, 'mail', 'mails')} (${lista(r.fallidos.map((m) => m.quien))}): lo volvemos a intentar.`);
if (fallaPlanilla) partes.push(`No pudimos anotarlo en la planilla (${fallaPlanilla}): lo volvemos a intentar (los mails que salieron no se repiten).`);

const aMano = $('Ejecutar ahora').isExecuted;
return [
  {
    json: {
      resultado: fallaPlanilla || (r.fallidos.length && !r.enviados.length) ? 'error' : 'ok',
      detalle: partes.length ? partes.join(' ') : 'No había nada para reponer ni órdenes para mandar.',
      claves: r.claves,
      registrar: partes.length > 0 || aMano,
    },
  },
];
