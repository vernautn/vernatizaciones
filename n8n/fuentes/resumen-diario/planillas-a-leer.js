// Una lectura por planilla distinta: si pegaron el mismo link en varios
// campos, se lee una sola vez y después se separa por pestaña.
const config = $input.first().json;
const campos = [
  { papel: 'ventas', id: config.planillaVentas, gid: config.gidVentas },
  { papel: 'cobros', id: config.planillaCobros, gid: config.gidCobros },
  { papel: 'pendientes', id: config.planillaPendientes, gid: config.gidPendientes },
].filter((campo) => campo.id);

const porPlanilla = new Map();
for (const { papel, id, gid } of campos) {
  if (!porPlanilla.has(id)) porPlanilla.set(id, { id, papeles: [] });
  porPlanilla.get(id).papeles.push({ papel, gid: String(gid ?? '') });
}
return [...porPlanilla.values()].map((json) => ({ json }));
