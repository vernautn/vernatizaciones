// @incluir planillas
// La pestaña de los clientes: la del link, una que se llame «Clientes» o «Cumpleaños», o la primera.
const hojas = ($input.first().json.sheets ?? []).map((h) => h.properties ?? {});
const hoja = elegirHoja(hojas, $('Datos de la configuración').first().json.gid, [/cliente/, /cumple/]);
if (!hoja) throw new Error('vz: La planilla de clientes no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title), titulo: hoja.title } }];
