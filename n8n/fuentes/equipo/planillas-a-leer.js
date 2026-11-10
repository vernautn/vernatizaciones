// Las planillas que se leen: la del equipo y, si las elegiste, la de ausencias
// y la de pendientes (para ver qué tareas tiene quien va a faltar).
const config = $input.first().json;
return [
  { papel: 'equipo', id: config.equipo },
  { papel: 'ausencias', id: config.ausencias },
  { papel: 'pendientes', id: config.pendientes },
]
  .filter((p) => p.id)
  .map((json) => ({ json }));
