// @incluir planillas
// La pestaña de los documentos: la del link, una que se llame «Documentos», «Vencimientos», «Contratos» o «Capacitaciones», o la primera.
const hojas = ($input.first().json.sheets ?? []).map((h) => h.properties ?? {});
const hoja = elegirHoja(hojas, $('Datos de la configuración').first().json.gid, [/documento/, /vencimiento/, /contrato/, /capacitaci/]);
if (!hoja) throw new Error('vz: La planilla de documentos no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title), titulo: hoja.title } }];
