// Lo que se anota en el Historial cuando una factura no se cargó: no era una
// factura, ya estaba cargada, la IA no la pudo leer, o falló Drive o la
// planilla. El mail queda procesado igual, para no repetir el error en cada vuelta.
const previo = $prevNode.name;
const contexto =
  previo === 'Leer la factura con IA' ? $('Preparar el PDF').item.json : $('Datos de la factura').item.json;
const cual = `«${contexto.archivo}» del mail «${contexto.asunto}»`;

let resultado = 'error';
let detalle;
if (previo === '¿Es una factura?' && $json.estado === 'saltear') {
  resultado = 'ok';
  detalle = `Salteamos ${cual}: no parece una factura.`;
} else if (previo === '¿Es una factura?' && $json.estado === 'duplicada') {
  resultado = 'ok';
  const f = $json.factura;
  const donde = $json.filaPrevia ? `ya estaba cargada en tu planilla (fila ${$json.filaPrevia})` : 'llegó dos veces';
  detalle = `La factura ${f.comprobante} de ${f.proveedor} (${cual}) ${donde}: no la cargamos de nuevo.`;
} else if (previo === '¿Es una factura?' || previo === 'Leer la factura con IA') {
  detalle = `No pudimos leer la factura ${cual}. Cargala a mano.`;
} else if (previo === 'Guardar el PDF en Drive') {
  detalle = `No pudimos guardar en tu Drive la factura ${cual}. Revisá que tu cuenta de Google siga conectada y cargala a mano.`;
} else {
  detalle = `No pudimos cargar en tu planilla la factura ${cual}. Revisá que la cuenta de Google conectada pueda editarla y cargala a mano.`;
}

return { json: { mensajeId: contexto.mensajeId, resultado, detalle: detalle.slice(0, 1900) } };
