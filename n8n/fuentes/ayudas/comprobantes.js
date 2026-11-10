// --- Comprobantes de proveedores (n8n/fuentes/ayudas/comprobantes.js; no depende de otras ayudas) ---
// Para reconocer la misma factura aunque esté escrita distinto: «Factura B
// 0003-00012345», «FC B 3-12345» o «B 00003-00012345» son la misma.
const sinTildes = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/** Tipo, letra, punto de venta y número de un comprobante (lo que se pueda leer). */
function partesComprobante(texto) {
  const t = sinTildes(texto);
  const tipo = /cr[e]?dito|\bnc\b/.test(t) ? 'nc' : /d[e]?bito|\bnd\b/.test(t) ? 'nd' : /ticket/.test(t) ? 'tk' : /recibo/.test(t) ? 'rc' : 'fc';
  const letra = (t.match(/(?:^|[^a-z])([abcem])(?=[^a-z]|$)/) ?? [])[1] ?? '';
  const conPunto = t.match(/(\d{1,5})\s*[-/]\s*(\d{1,8})/);
  if (conPunto) return { tipo, letra, pv: Number(conPunto[1]), numero: Number(conPunto[2]) };
  const digitos = (t.match(/\d{4,}/g) ?? []).sort((a, b) => b.length - a.length)[0];
  return { tipo, letra, pv: 0, numero: digitos ? Number(digitos) : 0 };
}

/** Quien emite: el CUIT (11 números) o el nombre sin «SA», «SRL», puntos ni espacios. */
function emisorDe(cuit, proveedor) {
  const numeros = String(cuit ?? '').replace(/\D/g, '');
  if (numeros.length === 11) return `c${numeros}`;
  const nombre = sinTildes(proveedor)
    .replace(/\./g, '')
    .replace(/\b(sa|sas|srl|sh|scs|sociedad anonima|de|del|la|el|los|las|y)\b/g, ' ')
    .replace(/[^a-z0-9]/g, '');
  return nombre ? `n${nombre}` : '';
}

/** Lo que identifica a una factura: emisor, tipo, letra, punto de venta y número ('' si no tiene número). */
function claveComprobante({ cuit, proveedor, comprobante }) {
  const emisor = emisorDe(cuit, proveedor);
  const p = partesComprobante(comprobante);
  if (!emisor || !p.numero) return '';
  return `${emisor}|${p.tipo}${p.letra}|${p.pv}-${p.numero}`;
}

/** Si dos nombres de proveedor son el mismo (sin «SA», «SRL», tildes ni signos). */
const mismoProveedor = (a, b) => {
  const x = emisorDe('', a);
  const y = emisorDe('', b);
  return Boolean(x) && x === y;
};
// --- Fin de los comprobantes ---
