// @incluir planillas
// La pestaña de los pedidos: la del link (#gid=…), una que se llame «Pedidos»
// u «Órdenes», o la primera.
const hojas = ($input.first().json.sheets ?? []).map((hoja) => hoja.properties ?? {});
const gid = String($('Datos de la configuración').first().json.gid ?? '');
const hoja = elegirHoja(hojas, gid, [/pedido/, /orden/]);
if (!hoja) throw new Error('vz: La planilla de pedidos no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title) } }];
