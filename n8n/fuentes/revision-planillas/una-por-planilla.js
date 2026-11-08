// Una planilla por item. Solo las que usan automatizaciones funcionando: las
// que están en pausa no se revisan (fallarían recién al reanudarlas).
const { planillas = [] } = $input.first().json;
return planillas
  .map((p) => ({ id: p.id, usos: p.usos.filter((u) => !u.pausada) }))
  .filter((p) => p.usos.length > 0)
  .map((json) => ({ json }));
