// @incluir planillas
// La pestaña de los presupuestos: la del link (#gid=…), una que se llame
// «Presupuestos» (o «Cotizaciones»), o la primera.
const hojas = ($input.first().json.sheets ?? []).map((hoja) => hoja.properties ?? {});
const gid = String($('Datos de la configuración').first().json.gid ?? '');
const hoja = elegirHoja(hojas, gid, [/presupuesto/, /cotizacion/]);
if (!hoja) throw new Error('vz: La planilla de presupuestos no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title) } }];
