// Las planillas que se leen: la de stock, la de órdenes de compra y, si la
// configuraste, la de ventas (para calcular cuánto vendés). Pueden ser la
// misma, en distintas pestañas.
const config = $input.first().json;
return [
  { papel: 'stock', id: config.planillaStock },
  { papel: 'ordenes', id: config.planillaOrdenes },
  ...(config.planillaVentas ? [{ papel: 'ventas', id: config.planillaVentas }] : []),
].map((json) => ({ json }));
