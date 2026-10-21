// Los mails que todavía no se procesaron, del más viejo al más nuevo, hasta 10
// por vuelta (los demás quedan para la próxima). Si no hay, termina acá.
const nuevas = $input.first().json.nuevas ?? [];
if (nuevas.length === 0) return [];

const automatizacionId = $('Datos de la configuración').first().json.automatizacionId;
const mes = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Argentina/Buenos_Aires',
  year: 'numeric',
  month: '2-digit',
}).format(new Date());

return [
  {
    json: {
      mensajes: [...nuevas].reverse().slice(0, 10),
      mes,
      // Las carpetas que crea la app llevan la marca «vz» con el id de la automatización.
      consultaCarpetas:
        `appProperties has { key='vz' and value='${automatizacionId}' } ` +
        `and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    },
  },
];
