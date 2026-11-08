// @incluir planillas
// Lo que se anota en el Historial: solo si pasó algo (corre cada 15 minutos)
// o si se disparó a mano. Las claves son las de los mails que salieron.
const plan = $('Qué hacer').first().json;
const r = $('Resultado de los envíos').first().json;
const planilla = $('Anotar en la planilla');
const fallaPlanilla = planilla.isExecuted && planilla.first().json.error
  ? String(planilla.first().json.error.message ?? planilla.first().json.error).slice(0, 200)
  : '';
const lista = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0]);

const partes = [];
const avisos = r.enviados.filter((m) => m.estado !== 'resumen');
const resumen = r.enviados.find((m) => m.estado === 'resumen');
if (avisos.length) partes.push(`Avisamos a los clientes: ${lista(avisos.map((m) => `${m.quien} → ${m.estado}`))}.`);
if (resumen) {
  const cosas = [
    resumen.preparar ? plural(resumen.preparar, 'pedido para preparar', 'pedidos para preparar') : '',
    resumen.demorados ? plural(resumen.demorados, 'envío demorado', 'envíos demorados') : '',
    resumen.sinRetirar ? plural(resumen.sinRetirar, 'pedido sin retirar', 'pedidos sin retirar') : '',
    resumen.fallidos ? plural(resumen.fallidos, 'entrega fallida', 'entregas fallidas') : '',
  ].filter(Boolean);
  partes.push(`Te mandamos la hoja del día: ${lista(cosas)}.`);
}
if (r.fallidos.length) partes.push(`No pudimos mandar ${plural(r.fallidos.length, 'mail', 'mails')} (${lista(r.fallidos.map((m) => m.quien))}): lo volvemos a intentar.`);
if (plan.primeraVez) partes.push('Primera vuelta: anotamos el estado de cada pedido sin avisar a nadie; desde ahora avisamos cada cambio.');
if (plan.pendientes) partes.push(`${plural(plan.pendientes, 'aviso quedó', 'avisos quedaron')} para la próxima vuelta.`);
if (fallaPlanilla) partes.push(`No pudimos anotarlo en la planilla (${fallaPlanilla}): lo volvemos a intentar (los mails que salieron no se repiten).`);

const aMano = $('Ejecutar ahora').isExecuted;
return [
  {
    json: {
      resultado: fallaPlanilla || (r.fallidos.length && !r.enviados.length) ? 'error' : 'ok',
      detalle: partes.length ? partes.join(' ') : 'No hubo cambios de estado para avisar.',
      claves: r.claves,
      registrar: partes.length > 0 || aMano,
    },
  },
];
