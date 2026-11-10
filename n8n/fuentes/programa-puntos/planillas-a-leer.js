// Las planillas que se leen: la de ventas y la de puntos (pueden ser la misma, en distintas pestañas).
const config = $input.first().json;
return [
  { papel: 'ventas', id: config.ventas },
  { papel: 'puntos', id: config.planilla },
].map((json) => ({ json }));
