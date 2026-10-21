// Lo que se anota en el Historial.
const { nombre, email } = $('Datos del contacto').first().json;
const planillaFallo = $('La planilla falló').isExecuted;

return [
  {
    json: {
      resultado: planillaFallo ? 'error' : 'ok',
      detalle: planillaFallo
        ? `Cliente nuevo: ${nombre} (${email}). Le avisamos al vendedor y le mandamos la bienvenida, pero no pudimos guardarlo en tu planilla de clientes: revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.`
        : `Cliente nuevo: ${nombre} (${email}). Guardado en la planilla, bienvenida enviada y vendedor avisado.`,
    },
  },
];
