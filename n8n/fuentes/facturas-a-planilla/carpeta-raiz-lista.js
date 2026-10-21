// La carpeta «Facturas recibidas»: la recién creada o la que ya estaba. Si se
// acaba de crear, la del mes todavía no existe.
const antes = $('Carpetas').first().json;
const creada = $('Crear la carpeta Facturas').isExecuted;
const raizId = creada ? $('Crear la carpeta Facturas').first().json.id : antes.raizId;
const mesId = creada ? '' : antes.mesId;
const { mes } = $('¿Hay facturas nuevas?').first().json;
const automatizacionId = $('Datos de la configuración').first().json.automatizacionId;

return [
  {
    json: {
      raizId,
      mesId,
      faltaMes: !mesId,
      nuevaDelMes: {
        name: mes,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [raizId],
        appProperties: { vz: automatizacionId, vz_tipo: 'mes', vz_mes: mes },
      },
    },
  },
];
