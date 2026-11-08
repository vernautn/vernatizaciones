// Una planilla por item: todas las que usa la empresa (también las de
// automatizaciones en pausa: los datos son suyos igual), con su copia si ya
// tiene una.
const { planillas = [] } = $input.first().json;
return planillas.map((p) => ({ json: { id: p.id, copiaId: p.copiaId ?? '' } }));
