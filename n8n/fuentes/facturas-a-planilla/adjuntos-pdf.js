// Los PDF adjuntos de cada mail (puede haber más de uno): cada uno sigue por separado.
const salida = [];

$input.all().forEach((item, i) => {
  const mail = item.json;
  const contexto = $('Carpetas listas').itemMatching(i).json;
  const encabezado = (nombre) =>
    (mail.payload?.headers ?? []).find((h) => String(h.name).toLowerCase() === nombre)?.value ?? '';

  const pdfs = [];
  const recorrer = (parte) => {
    if (!parte) return;
    const esPdf = parte.mimeType === 'application/pdf' || /\.pdf$/i.test(parte.filename ?? '');
    if (esPdf && parte.body?.attachmentId) pdfs.push(parte);
    (parte.parts ?? []).forEach(recorrer);
  };
  recorrer(mail.payload);

  pdfs.forEach((parte, j) => {
    salida.push({
      json: {
        ...contexto,
        asunto: encabezado('subject') || '(sin asunto)',
        de: encabezado('from'),
        archivo: parte.filename || `factura-${j + 1}.pdf`,
        adjuntoId: parte.body.attachmentId,
      },
      pairedItem: { item: i },
    });
  });
});

return salida;
