// @incluir planillas
// La pestaña de las solicitudes: la del link (#gid=…), una que se llame
// «Cambios», «Devoluciones» o «Garantías» (o «Respuestas de formulario»), o la primera.
const hojas = ($input.first().json.sheets ?? []).map((hoja) => hoja.properties ?? {});
const gid = String($('Datos de la configuración').first().json.gid ?? '');
const hoja = elegirHoja(hojas, gid, [/cambio/, /devoluc/, /garantia/, /respuestas/]);
if (!hoja) throw new Error('vz: La planilla de cambios y devoluciones no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title) } }];
