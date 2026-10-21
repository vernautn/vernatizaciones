// La pestaña donde se cargan las facturas: la del link (#gid=…), una que se
// llame «Gastos» o la primera.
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
  hojas.find((h) => normalizar(h.title).includes('gasto')) ||
  hojas[0];
if (!hoja) throw new Error('vz: La planilla de gastos no tiene ninguna pestaña.');

// En la notación A1 el nombre va entre comillas simples (y las de adentro, duplicadas).
return [{ json: { hoja: `'${String(hoja.title).replace(/'/g, "''")}'` } }];
