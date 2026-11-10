// Las planillas que se leen: la de publicaciones y, si la configuraste, la de
// productos (para que la IA hable de lo que vendés).
const config = $input.first().json;
return [
  { papel: 'publicaciones', id: config.planilla },
  ...(config.productos ? [{ papel: 'productos', id: config.productos }] : []),
].map((json) => ({ json }));
