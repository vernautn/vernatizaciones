// @incluir planillas
// La pestaña de pendientes: la del link (#gid=…), una que se llame «Pendientes»
// o «Tareas», o la única que haya. Si la planilla tiene varias y ninguna se
// llama así, no se adivina (podría ser la de ventas).
// Lo comparten las automatizaciones que anotan tareas (n8n/fuentes/tareas).
const hojas = ($input.first().json.sheets ?? []).map((h) => h.properties ?? {});
const gid = String($('Datos de la configuración').first().json.pendientesGid ?? '');
const hoja =
  (gid && hojas.find((h) => String(h.sheetId) === gid)) ||
  hojas.find((h) => /pendiente|tarea/.test(normalizar(h.title))) ||
  (hojas.length === 1 ? hojas[0] : null);
if (!hoja) {
  throw new Error('vz: No encontramos la pestaña de pendientes: llamala «Pendientes» o pegá el link de esa pestaña.');
}
return [{ json: { hoja: rangoHoja(hoja.title) } }];
