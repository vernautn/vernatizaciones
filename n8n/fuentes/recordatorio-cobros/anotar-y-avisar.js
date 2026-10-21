// Qué anotar en «Último recordatorio» (solo lo que salió, así lo que falló se
// reintenta mañana) y el aviso a la empresa de las facturas vencidas.
const plan = $('Qué recordar').first().json;
const envios = $('Resultado de los envíos').isExecuted
  ? $('Resultado de los envíos').first().json
  : { enviados: [], fallidos: [] };

const data = [
  ...(plan.encabezadoUltimo ? [plan.encabezadoUltimo] : []),
  ...envios.enviados.map((r) => ({ range: r.celda, values: [[r.marca]] })),
  ...plan.anotar,
];

const lineas = plan.impagas.map(
  (f) =>
    `• ${f.cliente}${f.numero ? ` — factura ${f.numero}` : ''} — ${f.monto} — venció el ${f.vencimiento} ` +
    `(hace ${f.diasVencida} ${f.diasVencida === 1 ? 'día' : 'días'})` +
    (f.conMail ? '' : ' — no tiene mail en la planilla: no le pudimos escribir'),
);
const avisoTexto = [
  plan.impagas.length === 1 ? 'Esta factura venció y sigue sin pagar:' : 'Estas facturas vencieron y siguen sin pagar:',
  '',
  ...lineas,
  '',
  'A los clientes con mail en la planilla ya les mandamos un recordatorio. Cuando las cobres, marcalas como «Pagada» en la planilla.',
].join('\n');

return [
  {
    json: {
      hayQueAnotar: data.length > 0,
      cuerpo: { valueInputOption: 'RAW', data },
      impagas: plan.impagas.length,
      avisoAsunto: plan.impagas.length === 1 ? 'Una factura vencida sigue sin pagar' : `${plan.impagas.length} facturas vencidas siguen sin pagar`,
      avisoTexto,
      enviados: envios.enviados.length,
      fallidos: envios.fallidos.length,
    },
  },
];
