// @incluir planillas
// @incluir celdas
// Los links que creó Mercado Pago (los items vienen en el mismo orden que los
// pedidos): pasan a «Esperando pago» con su link, referencia, fecha y
// vencimiento. Si Mercado Pago no lo creó, queda en «Revisar» con el motivo.
// Si la cuenta de Mercado Pago se desconectó, se avisa como error (así la web
// lo detecta y te pide volver a conectarla).
const plan = $('Qué hacer').first().json;
const hoja = plan.hoja;
const col = plan.columnas;
const hoy = hoyISO();
const cambios = [];
const creados = [];
const fallidos = [];
if ($('Crear el link').isExecuted) {
  $('Crear el link').all().forEach((item, i) => {
    const pedido = $('Un pedido por link').all()[i].json;
    const r = item.json ?? {};
    const anotar = (campo, valor) => cambios.push(celda(hoja, pedido.fila, col[campo], valor));
    const error = r.error ? String(r.error.message ?? r.error.description ?? r.error) : '';
    if (/needs to be reconnected/i.test(error)) throw new Error(error);
    if (!error && /^https:\/\//.test(String(r.init_point ?? ''))) {
      anotar('link', r.init_point);
      anotar('referencia', pedido.ref);
      anotar('creado', hoy);
      anotar('vence', pedido.vence);
      anotar('estado', 'Esperando pago');
      if (pedido.limpiarComentario) anotar('comentario', '');
      creados.push({ ...pedido, link: r.init_point });
    } else {
      const motivo = `No pudimos crear el link en Mercado Pago${error ? `: ${error.slice(0, 200)}` : ''}.`;
      anotar('estado', 'Revisar');
      anotar('comentario', seguro(motivo));
      fallidos.push(`fila ${pedido.fila}${pedido.cliente ? ` (${pedido.cliente})` : ''}`);
    }
  });
}
return [{ json: { cambios, creados, fallidos } }];
