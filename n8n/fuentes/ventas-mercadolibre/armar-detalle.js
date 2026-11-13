// @incluir planillas
// El detalle del Historial y, si la empresa lo pidió, el aviso de las
// publicaciones vendidas que quedaron con pocas unidades (de «Ver el stock»;
// si falló, las ventas igual quedaron cargadas y no se avisa).
const config = $('Datos de la configuración').first().json;
const { ventas } = $('Ventas para cargar').first().json;
const minimo = numero(config.stockMinimo) ?? 0;
// El multiget devuelve una lista de { code, body }; n8n la parte en items.
const publicaciones = $input
  .all()
  .map((i) => i.json)
  .flatMap((j) => (Array.isArray(j) ? j : [j]))
  .filter((r) => Number(r.code) === 200 && r.body)
  .map((r) => r.body);

const pocas = minimo > 0
  ? publicaciones.filter((p) => typeof p.available_quantity === 'number' && p.available_quantity <= minimo)
  : [];

const total = ventas.reduce((s, v) => s + v.monto, 0);
const corto = (t) => (t.length > 60 ? `${t.slice(0, 57)}…` : t);
let detalle =
  ventas.length === 1
    ? `Cargamos la venta de ${ventas[0].cliente} por ${pesos(ventas[0].monto)} (${corto(ventas[0].detalle.replace(/\n/g, ', '))}).`
    : `Cargamos ${ventas.length} ventas de Mercado Libre por ${pesos(total)} en total.`;
if (pocas.length) detalle += ` ${plural(pocas.length, 'publicación quedó', 'publicaciones quedaron')} con pocas unidades: te avisamos por mail.`;

return [
  {
    json: {
      resultado: 'ok',
      detalle,
      claves: ventas.map((v) => `mlv-${v.id}`).join(','),
      avisar: pocas.length > 0 && Boolean(texto(config.emailAviso)),
      asunto: pocas.length === 1 ? `${pocas[0].available_quantity === 1 ? "Queda 1" : `Quedan ${pocas[0].available_quantity}`} de «${corto(pocas[0].title)}» en Mercado Libre` : `${pocas.length} publicaciones de Mercado Libre con pocas unidades`,
      texto: [
        'Hola,',
        '',
        `Después de las últimas ventas, ${pocas.length === 1 ? 'esta publicación quedó' : 'estas publicaciones quedaron'} con ${minimo} unidades o menos:`,
        '',
        ...pocas.map((p) => `• ${p.title}: ${p.available_quantity === 0 ? 'sin stock (se pausa sola)' : `quedan ${p.available_quantity}`}${p.permalink ? `\n  ${p.permalink}` : ''}`),
        '',
        'Si tenés más, actualizá el stock desde Mercado Libre.',
        '',
        'vernatizaciones',
      ].join('\n'),
    },
  },
];
