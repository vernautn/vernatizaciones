// Las planillas que se leen: la de ventas y, si las elegiste, la de gastos y la de costos.
const config = $input.first().json;
return [
  { papel: 'ventas', id: config.ventas },
  { papel: 'gastos', id: config.gastos },
  { papel: 'costos', id: config.costos },
]
  .filter((p) => p.id)
  .map((json) => ({ json }));
