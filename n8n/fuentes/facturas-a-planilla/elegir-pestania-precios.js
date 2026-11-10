// La pestaña de la planilla de precios: la del link (#gid=…), una que se llame
// «Precios» o la primera. Si no se pudo leer, los precios no se cargan (las
// facturas sí) y el Historial lo dice.
if ($json.error) return [{ json: { hoja: '', error: true } }];
const normalizar = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
const hojas = ($json.sheets ?? []).map((hoja) => hoja.properties ?? {});
const gid = String($('Datos de la configuración').first().json.preciosGid ?? '');
const hoja =
  (gid && hojas.find((h) => String(h.sheetId) === gid)) ||
  hojas.find((h) => normalizar(h.title).includes('precio')) ||
  hojas[0];
if (!hoja) return [{ json: { hoja: '', error: true } }];
return [{ json: { hoja: `'${String(hoja.title).replace(/'/g, "''")}'`, error: false } }];
