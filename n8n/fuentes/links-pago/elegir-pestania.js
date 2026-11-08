// @incluir planillas
// La pestaña de los cobros: la del link (#gid=…), una que se llame «Links de
// pago» o «Cobros», o la primera.
const hojas = ($input.first().json.sheets ?? []).map((hoja) => hoja.properties ?? {});
const gid = String($('Datos de la configuración').first().json.gid ?? '');
const hoja = elegirHoja(hojas, gid, [/link/, /cobro/, /pago/]);
if (!hoja) throw new Error('vz: La planilla de links de pago no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title) } }];
