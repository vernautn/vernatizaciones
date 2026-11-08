// Lo que se anota en el Historial.
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
if (!$('Revisar').isExecuted) {
  return [{ json: { resultado: 'ok', detalle: 'Ninguna automatización funcionando usa planillas: no hay nada que revisar.' } }];
}
const r = $('Revisar').first().json;
const detalle = r.cantidad
  ? `Revisamos ${plural(r.revisadas, 'planilla', 'planillas')}: ${plural(r.cantidad, 'problema', 'problemas')}. Aviso enviado.`
  : `Revisamos ${plural(r.revisadas, 'planilla', 'planillas')}: todas se abren bien y tienen lo que esperamos.`;
return [{ json: { resultado: 'ok', detalle } }];
