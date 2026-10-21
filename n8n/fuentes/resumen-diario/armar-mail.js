// Arma el mail con el texto de la IA (respuesta de Gemini) y los números del día.
const respuesta = $input.first().json;
const candidato = respuesta.candidates?.[0];
// Si Google bloquea el pedido o la respuesta, no viene texto (o viene un finishReason como SAFETY).
const bloqueada =
  Boolean(respuesta.promptFeedback?.blockReason) ||
  !['STOP', 'MAX_TOKENS', undefined].includes(candidato?.finishReason);
const texto = (candidato?.content?.parts ?? [])
  .filter((parte) => !parte.thought && typeof parte.text === 'string')
  .map((parte) => parte.text)
  .join('')
  // Por si igual escribe en markdown: negritas y títulos, sin los símbolos.
  .replace(/\*\*(.+?)\*\*/g, '$1')
  .replace(/^#+\s*/gm, '')
  .trim();
if (bloqueada || !texto) {
  throw new Error('vz: La IA no pudo escribir el resumen de hoy. Vamos a volver a intentarlo mañana.');
}

const datos = $('Calcular los números del día').first().json;
const destinatarios = String($('Datos de la configuración').first().json.destinatarios)
  .split(',')
  .filter(Boolean);

const escapar = (t) =>
  String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const parrafos = texto
  .split(/\n\s*\n/)
  .map((p) => `<p style="margin:0 0 14px;line-height:1.5">${escapar(p.trim()).replace(/\n/g, '<br>')}</p>`)
  .join('');

const filas = [
  ['Ventas de hoy', `${datos.ventas.totalTexto} · ${datos.ventas.cantidad} ${datos.ventas.cantidad === 1 ? 'venta' : 'ventas'}`],
  ['Ventas de ayer', datos.ventas.ayer.totalTexto],
];
if (datos.cobros) filas.push(['Cobrado hoy', datos.cobros.totalTexto]);
if (datos.pendientes) {
  filas.push(['Pendientes sin terminar', String(datos.pendientes.sinTerminar)]);
  if (datos.pendientes.vencidos.cantidad > 0) filas.push(['Pendientes vencidos', String(datos.pendientes.vencidos.cantidad)]);
}
const tabla = filas
  .map(
    ([nombre, valor]) =>
      `<tr><td style="padding:6px 12px 6px 0;color:#4b5563">${escapar(nombre)}</td>` +
      `<td style="padding:6px 0;font-weight:600;text-align:right">${escapar(valor)}</td></tr>`,
  )
  .join('');

const html =
  '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#1f2937;max-width:560px">' +
  parrafos +
  `<table style="border-collapse:collapse;margin:8px 0 20px;font-size:14px">${tabla}</table>` +
  '<p style="margin:0;font-size:12px;color:#6b7280">Te lo manda vernatizaciones todos los días a la hora que elegiste.</p>' +
  '</div>';

return [
  {
    json: {
      asunto: `Tu resumen del ${datos.fechaTexto}`,
      html,
      detalle: `Resumen enviado a ${destinatarios.length} ${destinatarios.length === 1 ? 'destinatario' : 'destinatarios'}.`,
    },
  },
];
