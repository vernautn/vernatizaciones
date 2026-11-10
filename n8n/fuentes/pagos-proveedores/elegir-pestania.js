// @incluir planillas
// La pestaña de la planilla de gastos: la del link (#gid=…), una que se llame «Gastos» o la primera.
const hojas = ($input.first().json.sheets ?? []).map((h) => h.properties ?? {});
const hoja = elegirHoja(hojas, $('Datos de la configuración').first().json.gid, [/gasto/, /factura/]);
if (!hoja) throw new Error('vz: La planilla de gastos no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title) } }];
