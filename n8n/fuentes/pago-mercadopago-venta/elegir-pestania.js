// La pestaña de las ventas: la del link (#gid=…), una que se llame «Ventas»
// (o si no, «Ingresos» o «Cobros»), o la primera.
const normalizar = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const hojas = ($input.first().json.sheets ?? []).map((hoja) => hoja.properties ?? {});
const gid = String($('Datos de la configuración').first().json.gid ?? '');
const porNombre = (patron) => hojas.find((h) => patron.test(normalizar(h.title)));
const hoja =
  (gid && hojas.find((h) => String(h.sheetId) === gid)) ||
  porNombre(/venta/) ||
  porNombre(/ingreso/) ||
  porNombre(/cobro/) ||
  hojas[0];
if (!hoja) throw new Error('vz: La planilla de ventas no tiene ninguna pestaña.');

// En la notación A1 el nombre va entre comillas simples (y las de adentro, duplicadas).
return [{ json: { hoja: `'${String(hoja.title).replace(/'/g, "''")}'` } }];
