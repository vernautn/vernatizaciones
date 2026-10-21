// El PDF como archivo para subirlo a Drive, con un nombre que se entienda:
// «2026-10-14 Distribuidora Los Andes SRL Factura B 0003-00012345.pdf».
const { pdf, ...resto } = $json;
const { factura } = resto;
const nombre = [factura.fecha, factura.proveedor, factura.comprobante]
  .filter(Boolean)
  .join(' ')
  .replace(/[\\/:*?"<>|]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 150);

return {
  json: resto,
  binary: {
    data: {
      data: pdf,
      mimeType: 'application/pdf',
      fileName: nombre ? `${nombre}.pdf` : resto.archivo,
    },
  },
};
