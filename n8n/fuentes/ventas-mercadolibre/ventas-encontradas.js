// @incluir planillas
// Las ventas pagadas de la búsqueda, con lo que va a la planilla. Las
// canceladas no llegan (la búsqueda pide solo «paid»). Si no hay, termina acá.
const config = $('Datos de la configuración').first().json;
const activada = Number(config.desde) * 1000;
const resultados = $input.first().json.results ?? [];

// Fecha y hora de Argentina, como «2026-11-12 17:42» (Sheets la toma como fecha y el Resumen diario la cuenta).
function fechaHora(iso) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

const ventas = resultados
  .filter((o) => String(o.status) === 'paid')
  .filter((o) => !activada || Date.parse(o.date_created) >= activada)
  .map((o) => {
    const articulos = (o.order_items ?? []).map((i) => ({
      id: String(i.item?.id ?? ''),
      titulo: texto(i.item?.title),
      cantidad: Number(i.quantity) || 1,
    }));
    const comprador = o.buyer ?? {};
    const nombre = [texto(comprador.first_name), texto(comprador.last_name)].filter(Boolean).join(' ');
    return {
      id: String(o.id),
      fecha: fechaHora(o.date_closed || o.date_created),
      cliente: nombre || texto(comprador.nickname) || 'Comprador de Mercado Libre',
      detalle: articulos.map((a) => `${a.cantidad} x ${a.titulo}`).join('\n'),
      monto: Number(o.total_amount ?? o.paid_amount) || 0,
      articulos,
    };
  });

if (ventas.length === 0) return [];
return [{ json: { ventas, claves: ventas.map((v) => `mlv-${v.id}`).join(',') } }];
