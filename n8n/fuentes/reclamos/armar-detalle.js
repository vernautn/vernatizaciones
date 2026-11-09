// @incluir planillas
// Lo que se anota en el Historial: solo si pasó algo (corre cada 15 minutos)
// o si se disparó a mano. Las claves son las de los mails que salieron y las
// de los reclamos que se sumaron (solo si la planilla se escribió bien: si
// no, se vuelven a sumar en la vuelta siguiente).
const plan = $('Qué hacer').first().json;
const r = $('Resultado de los envíos').first().json;
const juntos = $('Juntar los cambios').first().json;
const planilla = $('Anotar en la planilla');
const fallaPlanilla = planilla.isExecuted && planilla.first().json.error
  ? String(planilla.first().json.error.message ?? planilla.first().json.error).slice(0, 200)
  : '';
const lista = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : xs[0]);

const partes = [];
const agregados = fallaPlanilla ? [] : juntos.agregados;
if (agregados.length) {
  const origenes = [...new Set(agregados.map((a) => a.origen))];
  partes.push(
    `${agregados.length === 1 ? 'Sumamos el reclamo' : 'Sumamos los reclamos'} ${lista(agregados.map((a) => `N° ${a.numero}`))} (por ${lista(origenes)}) a tu planilla.`,
  );
}
const avisos = r.enviados.filter((m) => m.quien !== 'vos');
const resumen = r.enviados.find((m) => m.estado === 'resumen');
if (avisos.length) partes.push(`Avisamos a los clientes: ${lista(avisos.map((m) => `${m.quien} → ${m.estado}`))}.`);
if (resumen) {
  partes.push(
    `Te mandamos el resumen: ${plural(resumen.abiertos, 'reclamo abierto', 'reclamos abiertos')}${resumen.atrasados ? `, ${resumen.atrasados} fuera de plazo` : ''}.`,
  );
}
if (r.fallidos.length) partes.push(`No pudimos mandar ${plural(r.fallidos.length, 'mail', 'mails')}: lo volvemos a intentar.`);
if (plan.primeraVez) partes.push('Primera vuelta: anotamos el estado de cada reclamo sin avisar a nadie; desde ahora avisamos cada cambio.');
if (plan.pendientes) partes.push(`${plural(plan.pendientes, 'aviso o reclamo quedó', 'avisos o reclamos quedaron')} para la próxima vuelta.`);
if (plan.problemaContactos) partes.push(`No pudimos leer los reclamos de tu planilla de contactos: ${plan.problemaContactos}.`);
if (fallaPlanilla) partes.push(`No pudimos anotarlo en la planilla (${fallaPlanilla}): lo volvemos a intentar (los mails que salieron no se repiten).`);

const aMano = $('Ejecutar ahora').isExecuted;
const claves = [r.claves, ...agregados.map((a) => a.clave)].filter(Boolean).join(',');
return [
  {
    json: {
      resultado: fallaPlanilla || plan.problemaContactos || (r.fallidos.length && !r.enviados.length) ? 'error' : 'ok',
      detalle: partes.length ? partes.join(' ') : 'No hubo reclamos nuevos ni cambios de estado para avisar.',
      claves,
      registrar: partes.length > 0 || aMano,
    },
  },
];
