// Las planillas que se leen: la de campañas y la lista de clientes (la de
// «Lista de clientes al día», con «Segmento» y «Tipo»). Pueden ser la misma,
// en distintas pestañas.
const config = $input.first().json;
return [
  { papel: 'campanias', id: config.planilla },
  { papel: 'clientes', id: config.clientes },
].map((json) => ({ json }));
