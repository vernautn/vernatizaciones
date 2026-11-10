// Las planillas que se leen: la de pendientes y, si la elegiste, la del equipo (para saber el mail de cada persona).
const config = $input.first().json;
return [
  { papel: 'pendientes', id: config.pendientes },
  { papel: 'equipo', id: config.equipo },
]
  .filter((p) => p.id)
  .map((json) => ({ json }));
