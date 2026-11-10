// @incluir planillas
// La pestaña de las reseñas: la del link (#gid=…), una que se llame «Reseñas» u «Opiniones», o la primera.
const hojas = ($input.first().json.sheets ?? []).map((hoja) => hoja.properties ?? {});
const gid = String($('Datos de la configuración').first().json.gid ?? '');
const hoja = elegirHoja(hojas, gid, [/resena/, /opinion/, /comentario/]);
if (!hoja) throw new Error('vz: La planilla de reseñas no tiene ninguna pestaña.');
return [{ json: { hoja: rangoHoja(hoja.title) } }];
