// @incluir planillas
// El reporte: los números de la semana y, si la IA respondió, su comentario.
const { datos } = $('Calcular la semana').first().json;

let comentario = '';
if ($prevNode.name === 'Escribir el comentario con IA') {
  const salida = $input.first()?.json ?? {};
  const candidato = salida.candidates?.[0];
  const bloqueado = salida.error || salida.promptFeedback?.blockReason || !['STOP', 'MAX_TOKENS'].includes(candidato?.finishReason ?? 'STOP');
  if (!bloqueado) {
    comentario = (candidato?.content?.parts ?? [])
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();
  }
}

const v = datos.variacion;
const contraAnterior =
  v === null ? 'La semana anterior no tenía ventas para comparar.' : v === 0 ? 'Igual que la semana anterior.' : `${v > 0 ? '+' : ''}${v}% contra la semana anterior (${pesos(datos.anterior.total)}).`;
const lineas = [
  `Ventas de la semana ${datos.semana}`,
  '',
  datos.cantidad
    ? `Vendiste ${pesos(datos.total)} en ${plural(datos.cantidad, 'venta', 'ventas')} (ticket promedio ${pesos(datos.ticket)}). ${contraAnterior}`
    : `No hay ventas cargadas esa semana en tu planilla. ${v === null ? '' : `La anterior fueron ${pesos(datos.anterior.total)}.`}`.trim(),
];
if (datos.mejorDia) lineas.push(`El mejor día fue el ${datos.mejorDia.dia}, con ${pesos(datos.mejorDia.total)}.`);
if (datos.masVendido.length) {
  lineas.push('', 'Lo que más se vendió:', ...datos.masVendido.map((d) => `• ${d.nombre}: ${pesos(d.total)}`));
}
if (datos.mejoresClientes.length) {
  lineas.push('', 'Tus mejores clientes:', ...datos.mejoresClientes.map((c) => `• ${c.nombre}: ${pesos(c.total)}`));
}
if (datos.medios.length) {
  lineas.push('', `Medios de pago: ${datos.medios.map((m) => `${m.nombre} ${m.porcentaje}%`).join(' · ')}`);
}
if (comentario) lineas.push('', comentario);

const detalle = datos.cantidad
  ? `Reporte de la semana ${datos.semana} enviado: ${pesos(datos.total)} en ${plural(datos.cantidad, 'venta', 'ventas')}${v === null ? '' : ` (${v > 0 ? '+' : ''}${v}%)`}.`
  : `Reporte de la semana ${datos.semana} enviado: no había ventas cargadas.`;

return [
  {
    json: {
      asunto: `Tu semana: ${datos.cantidad ? `${pesos(datos.total)} en ventas` : 'sin ventas cargadas'}`,
      texto: lineas.join('\n'),
      resultado: 'ok',
      detalle: comentario ? detalle : `${detalle} (Sin el comentario de la IA: no respondió.)`,
    },
  },
];
