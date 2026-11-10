// @incluir gastos
// @incluir comprobantes
// Lo que hay en la planilla de gastos: los títulos (si falta «Categoría», se
// agrega al final) y las facturas ya cargadas, para no cargar dos veces la
// misma (ver «Datos de la factura»).
const valores = $input.first().json.values ?? [];
const encabezados = (valores[0] ?? []).map((t) => String(t ?? ''));
const reconocidos = encabezados.filter((t) => columnaGasto(t)).length;
// Planilla vacía o con títulos desconocidos: se carga en el orden de la planilla modelo.
const usaModelo = encabezados.length === 0 || reconocidos < 2;
const titulos = usaModelo ? (encabezados.length === 0 ? [] : MODELO_GASTOS) : [...encabezados];

let agregarCategoria = '';
if (!usaModelo && !encabezados.some((t) => columnaGasto(t) === 'categoria')) {
  // La letra de la columna nueva (A, B… Z, AA…).
  let letra = '';
  for (let n = encabezados.length + 1; n > 0; n = Math.floor((n - 1) / 26)) letra = String.fromCharCode(65 + ((n - 1) % 26)) + letra;
  agregarCategoria = `${$('Elegir la pestaña').first().json.hoja}!${letra}1`;
  titulos.push('Categoría');
}

const indice = {};
(usaModelo ? MODELO_GASTOS : encabezados).forEach((t, i) => {
  const c = columnaGasto(t);
  if (c && indice[c] === undefined) indice[c] = i;
});
const cargadas = [];
valores.slice(1).forEach((fila, i) => {
  const dato = (c) => (indice[c] === undefined ? '' : fila[indice[c]]);
  const clave = claveComprobante({ cuit: dato('cuit'), proveedor: dato('proveedor'), comprobante: dato('comprobante') });
  const monto = Number(dato('monto'));
  if (clave && Number.isFinite(monto)) cargadas.push({ clave, monto, fila: i + 2 });
});

return [{ json: { encabezados: encabezados.length === 0 ? [] : titulos, agregarCategoria, cargadas } }];
