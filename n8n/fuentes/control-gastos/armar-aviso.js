// @incluir planillas
// El mail con lo nuevo para revisar (lo que ya te avisamos otro día no se repite).
const { hallazgos } = $('Qué revisar').first().json;
const nuevas = new Set($input.first().json.nuevas ?? []);
const aAvisar = hallazgos.filter((h) => nuevas.has(h.clave));
if (aAvisar.length === 0) return [{ json: { nada: true, claves: '' } }];

const config = $('Datos de la configuración').first().json;
const SECCIONES = [
  ['repetidas', 'Facturas que parecen repetidas'],
  ['ordenes', 'Facturas y órdenes de compra'],
  ['precios', 'Precios que subieron'],
  ['presupuesto', 'Presupuesto del mes'],
];
const partes = [];
for (const [seccion, titulo] of SECCIONES) {
  const lista = aAvisar.filter((h) => h.seccion === seccion);
  if (lista.length) partes.push(`${titulo}:\n${lista.map((h) => `- ${h.texto}`).join('\n')}`);
}
const cuerpo = `Hola:\n\nEn el control de gastos de hoy encontramos ${plural(aAvisar.length, 'cosa', 'cosas')} para revisar.\n\n${partes.join('\n\n')}\n\nCada aviso te llega una sola vez. No cambiamos nada en tu planilla de gastos.${config.empresa ? `\n\n${config.empresa}` : ''}`;
return [
  {
    json: {
      nada: false,
      asunto: `Control de gastos: ${plural(aAvisar.length, 'cosa', 'cosas')} para revisar`,
      texto: cuerpo,
      cantidad: aAvisar.length,
      claves: aAvisar.map((h) => h.clave).join(','),
    },
  },
];
