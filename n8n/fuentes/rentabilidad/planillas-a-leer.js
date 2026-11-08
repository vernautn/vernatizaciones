// Las dos planillas que se cruzan: la de ventas y la de costos (la de stock
// sirve, si tiene «Costo»). Puede ser la misma, en dos pestañas.
const config = $input.first().json;
return [
  { papel: 'ventas', id: config.planillaVentas },
  { papel: 'costos', id: config.planillaCostos },
].map((json) => ({ json }));
