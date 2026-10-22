// La pestaña con el stock: la del link (#gid=…), una que se llame «Stock»,
// «Inventario» o «Productos», o la primera.
const normalizar = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const hojas = ($input.first().json.sheets ?? []).map((hoja) => hoja.properties ?? {});
const gid = String($('Datos de la configuración').first().json.gid ?? '');
const hoja =
  (gid && hojas.find((h) => String(h.sheetId) === gid)) ||
  hojas.find((h) => /stock|inventario|producto/.test(normalizar(h.title))) ||
  hojas[0];
if (!hoja) throw new Error('vz: La planilla de stock no tiene ninguna pestaña.');

// En la notación A1 el nombre va entre comillas simples (y las de adentro, duplicadas).
return [{ json: { hoja: `'${String(hoja.title).replace(/'/g, "''")}'`, titulo: String(hoja.title) } }];
