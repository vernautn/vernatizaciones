// Cuando no se pudo cargar una venta en la planilla. El pago NO queda como
// registrado: se vuelve a intentar en la próxima vuelta (el comprobante sale
// recién cuando se carga). Un solo aviso por vuelta y con el mismo texto,
// así el Historial no repite el error en cada vuelta.
return [
  {
    json: {
      clave: '',
      resultado: 'error',
      detalle:
        'No pudimos cargar ventas de Mercado Pago en tu planilla. Revisá que el link esté bien y que la cuenta ' +
        'de Google conectada pueda editarla. Lo volvemos a intentar cada 5 minutos.',
    },
  },
];
