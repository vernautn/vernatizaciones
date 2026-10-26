// @incluir planillas
// La pestaña de los gastos: la del link, una que se llame «Gastos», «Facturas», «Proveedores» o «Compras», o la primera.
const hojas = ($input.first().json.sheets ?? []).map((h) => h.properties ?? {});
const hoja = elegirHoja(hojas, $('Datos de la configuración').first().json.gid, [/gasto/, /factura/, /proveedor/, /compra/]);
if (!hoja) throw new Error('vz: La planilla de gastos no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title), titulo: hoja.title } }];
