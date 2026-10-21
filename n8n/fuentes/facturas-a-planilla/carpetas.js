// ¿Ya existen la carpeta «Facturas recibidas» y la del mes? Se reconocen por la
// marca que les pone la app (con drive.file, la app solo ve lo que creó ella).
const { mes } = $('¿Hay facturas nuevas?').first().json;
const automatizacionId = $('Datos de la configuración').first().json.automatizacionId;
const carpetas = $input.first().json.files ?? [];

const raiz = carpetas.find((c) => c.appProperties?.vz_tipo === 'raiz');
const delMes = raiz && carpetas.find((c) => c.appProperties?.vz_tipo === 'mes' && c.appProperties?.vz_mes === mes);

return [
  {
    json: {
      raizId: raiz?.id ?? '',
      mesId: delMes?.id ?? '',
      faltaRaiz: !raiz,
      nuevaRaiz: {
        name: 'Facturas recibidas',
        mimeType: 'application/vnd.google-apps.folder',
        appProperties: { vz: automatizacionId, vz_tipo: 'raiz' },
      },
    },
  },
];
