// Lo que todavía no se avisó (según /api/n8n/nuevos), en un solo mail por
// tema. Si ya estaba todo avisado, termina acá.
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const avisos = $('Qué revisar').first().json.avisos.filter((a) => nuevas.has(a.clave));
if (!avisos.length) return [];
const config = $('Datos de la configuración').first().json;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const de = (tipo) => avisos.filter((a) => a.tipo === tipo);
const secciones = [
  ['Contracargos (Mercado Pago ya te descontó la plata):', de('contracargo')],
  ['Reclamos abiertos:', de('reclamo')],
  ['Pagos que parecen duplicados:', de('duplicado')],
  ['Para revisar antes de entregar (señales de posible fraude, no son una certeza):', de('fraude')],
];
const lineas = ['Hola:', '', `Encontramos esto en los pagos de Mercado Pago de ${config.empresa}:`, ''];
for (const [titulo, lista] of secciones) {
  if (lista.length) lineas.push(titulo, ...lista.map((a) => a.linea), '');
}
lineas.push('Todo esto lo ves con más detalle en tu cuenta de Mercado Pago, buscando el número de operación.');

const resumen = [
  de('contracargo').length && plural(de('contracargo').length, 'contracargo', 'contracargos'),
  de('reclamo').length && plural(de('reclamo').length, 'reclamo', 'reclamos'),
  de('duplicado').length && plural(de('duplicado').length, 'pago duplicado', 'pagos duplicados'),
  de('fraude').length && plural(de('fraude').length, 'pago para revisar', 'pagos para revisar'),
].filter(Boolean);
const enTexto = resumen.length > 1 ? `${resumen.slice(0, -1).join(', ')} y ${resumen.at(-1)}` : resumen[0];

return [{
  json: {
    asunto: `Mercado Pago: ${enTexto}`,
    texto: lineas.join('\n'),
    resultado: 'ok',
    detalle: `${enTexto[0].toUpperCase()}${enTexto.slice(1)}. Te avisamos.`,
    claves: avisos.map((a) => a.clave).join(','),
  },
}];
