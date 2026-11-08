// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir presupuestos
// Todo lo que se anota en la planilla en esta vuelta, en un solo pedido
// (values:batchUpdate, celda por celda): vencidos y presupuestos para
// revisar, los que salieron y los borradores. Los borradores de la IA quedan
// en «Revisar» con lo que pidió el cliente en «Comentario»: el total lo pone
// la lista de precios (si están todos los productos), nunca la IA.
const plan = $('Qué hacer').first().json;
const resultado = $('Resultado de los envíos').first().json;
const hoja = plan.hoja;
const col = plan.columnas;
const precios = plan.precios.map((p) => ({ ...p, clave: normalizar(p.producto) }));
const data = [...plan.cambios, ...resultado.cambios];

const borradoresIA = [];
const borradoresFallidos = [];
if ($('Armar el borrador con IA').isExecuted) {
  $input.all().forEach((item, i) => {
    const b = $('Pedir los borradores').itemMatching(i).json;
    const anotar = (campo, valor) => data.push(celda(hoja, b.fila, col[campo], valor));
    const salida = item.json ?? {};
    const candidato = salida.candidates?.[0];
    const bloqueada =
      Boolean(salida.promptFeedback?.blockReason) || !['STOP', 'MAX_TOKENS'].includes(candidato?.finishReason ?? 'STOP');
    let leido = null;
    if (!salida.error && !bloqueada) {
      try {
        leido = JSON.parse(
          (candidato?.content?.parts ?? [])
            .filter((parte) => !parte.thought && typeof parte.text === 'string')
            .map((parte) => parte.text)
            .join(''),
        );
      } catch {
        leido = null;
      }
    }
    const lineas = (Array.isArray(leido?.lineas) ? leido.lineas : [])
      .map((l) => ({ cantidad: Number(l?.cantidad), producto: String(l?.producto ?? '').replace(/\s+/g, ' ').trim().slice(0, 150) }))
      .filter((l) => l.producto && Number.isFinite(l.cantidad) && l.cantidad > 0 && l.cantidad < 100000)
      .slice(0, 50);
    anotar('estado', 'Revisar');
    if (!lineas.length) {
      anotar('comentario', 'La IA no pudo armarlo: completá el detalle y el total, y poné «Enviar».');
      borradoresFallidos.push(b.quien);
      return;
    }
    const detalle = lineas.map((l) => `${l.cantidad} x ${precioDe(l.producto, precios)?.producto ?? l.producto}`).join('\n');
    const calculo = lineasDe(detalle, null, precios);
    const faltan = [
      ...new Set([
        ...calculo.sinPrecio,
        ...(Array.isArray(leido.faltan) ? leido.faltan.map((t) => String(t).trim().slice(0, 100)).filter(Boolean) : []),
      ]),
    ].slice(0, 10);
    const nota = String(leido.nota ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
    anotar('detalle', seguro(detalle));
    if (calculo.suma !== null) anotar('total', calculo.suma);
    const comentario = [
      'Borrador de la IA: revisalo y poné «Enviar».',
      faltan.length ? `Falta el precio de ${enumerar(faltan)}.` : '',
      nota ? `Nota: ${nota}` : '',
      `Pedido original: ${b.pedido.replace(/\s+/g, ' ')}`,
    ].filter(Boolean).join(' ');
    anotar('comentario', seguro(comentario.slice(0, 1500)));
    borradoresIA.push(b.quien);
  });
}

// La primera vez que se anota algo, también los títulos de las columnas que faltaban.
const todo = data.length ? [...plan.nuevas, ...data] : [];
return [
  {
    json: {
      hayQueAnotar: todo.length > 0,
      cuerpo: { valueInputOption: 'USER_ENTERED', data: todo },
      borradoresIA,
      borradoresFallidos,
    },
  },
];
