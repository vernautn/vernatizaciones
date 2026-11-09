// @incluir planillas
// La pestaña de los reclamos: la del link (#gid=…), una que se llame
// «Reclamos» (o «Respuestas de formulario»), o la primera.
const hojas = ($input.first().json.sheets ?? []).map((hoja) => hoja.properties ?? {});
const gid = String($('Datos de la configuración').first().json.gid ?? '');
const hoja = elegirHoja(hojas, gid, [/reclamo/, /queja/, /respuestas/]);
if (!hoja) throw new Error('vz: La planilla de reclamos no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title) } }];
