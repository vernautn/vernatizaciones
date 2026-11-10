// Las planillas que se leen: la de gastos y, si las elegiste, la de órdenes de
// compra, la de precios y la de presupuesto (pueden ser pestañas de la misma).
const config = $input.first().json;
return [
  { papel: 'gastos', id: config.gastos },
  { papel: 'ordenes', id: config.ordenes },
  { papel: 'precios', id: config.precios },
  { papel: 'presupuesto', id: config.presupuesto },
]
  .filter((p) => p.id)
  .map((json) => ({ json }));
