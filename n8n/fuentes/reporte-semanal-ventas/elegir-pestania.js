// @incluir planillas
// La pestaña de las ventas: la del link, una que se llame «Ventas», o la primera.
const hojas = ($input.first().json.sheets ?? []).map((h) => h.properties ?? {});
const hoja = elegirHoja(hojas, $('Datos de la configuración').first().json.gid, [/venta/]);
if (!hoja) throw new Error('vz: La planilla de ventas no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title), titulo: hoja.title } }];
