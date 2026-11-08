// Lo que se anota en el Historial cuando un cliente responde un presupuesto
// (la respuesta ya quedó en la planilla; el aviso para vos puede fallar).
const b = $('Buscar el presupuesto').first().json;
const fallo = Boolean($input.first().json.error);
return [
  {
    json: {
      resultado: 'ok',
      detalle: `${b.detalle}${fallo ? ' No pudimos mandarte el aviso por mail: miralo en tu planilla.' : ''}`,
      claves: '',
      registrar: true,
    },
  },
];
