// @incluir categorias
// @incluir comprobantes
// Lo que leyó la IA, revisado. estado: «ok» (se carga), «saltear» (no es una
// factura), «ilegible» o «duplicada» (ya está en la planilla, o llegó dos
// veces en esta vuelta: no se carga de nuevo). No tira errores: cada factura
// se resuelve sola. Corre una vez para todas (para ver las repetidas entre sí).
const config = $('Datos de la configuración').first().json;
const categorias = listaDeCategorias(config.categorias);
const { cargadas = [] } = $('Columnas de la planilla').first().json;
const enLaPlanilla = new Map(cargadas.map((c) => [c.clave, c]));
const enEstaVuelta = new Map();

const texto = (valor) => String(valor ?? '').trim();
const fecha = (valor) => (/^\d{4}-\d{2}-\d{2}$/.test(texto(valor)) ? texto(valor) : '');
const numeroONull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const mismoMonto = (a, b) => Math.abs(Number(a) - Number(b)) < 0.01;
const esTipoDeComprobante = (t) => /factura|nota de (cr|d)[eé]|ticket|recibo/i.test(texto(t));

return $input.all().map((item, i) => {
  const { pedido, ...contexto } = $('Preparar el PDF').itemMatching(i).json;
  const candidato = item.json.candidates?.[0];
  const respuesta = (candidato?.content?.parts ?? [])
    .filter((parte) => !parte.thought && typeof parte.text === 'string')
    .map((parte) => parte.text)
    .join('');
  let leido = null;
  try {
    leido = JSON.parse(respuesta);
  } catch {
    leido = null;
  }
  const total = Number(leido?.total);

  let estado = 'ok';
  if (!leido || typeof leido !== 'object') estado = 'ilegible';
  // Si dice que no es un comprobante pero leyó un tipo de comprobante, el emisor y el total, se carga igual
  // (mejor una fila para revisar que una factura salteada).
  else if (leido.esComprobante === false && !(esTipoDeComprobante(leido.tipo) && texto(leido.proveedor) && Number.isFinite(total) && leido.total !== null)) estado = 'saltear';
  else if (!texto(leido.proveedor) || leido.total === null || !Number.isFinite(total)) estado = 'ilegible';
  if (estado !== 'ok') return { json: { ...contexto, estado, factura: null }, pairedItem: { item: i } };

  // Las notas de crédito restan.
  const notaDeCredito = /cr[eé]dito/i.test(texto(leido.tipo));
  const factura = {
    proveedor: texto(leido.proveedor).slice(0, 200),
    cuit: texto(leido.cuit).replace(/\D/g, ''),
    comprobante: [texto(leido.tipo), texto(leido.numero)].filter(Boolean).join(' ').slice(0, 100),
    fecha: fecha(leido.fecha),
    vencimiento: fecha(leido.vencimiento),
    monto: notaDeCredito ? -Math.abs(total) : total,
    moneda: texto(leido.moneda).toUpperCase() || 'ARS',
    categoria: categoriaDe(leido.categoria, categorias),
    items: (Array.isArray(leido.items) ? leido.items : [])
      .map((x) => ({
        producto: texto(x?.producto).replace(/\s+/g, ' ').slice(0, 150),
        cantidad: numeroONull(x?.cantidad),
        precio: numeroONull(x?.precioUnitario),
      }))
      .filter((x) => x.producto && x.precio !== null && x.precio >= 0)
      .slice(0, 60),
  };

  // ¿Ya estaba? La misma factura (emisor, tipo, letra y número) con el mismo monto no se carga de nuevo.
  // Con otro monto se carga, pero el Historial pide revisarlas (puede que la IA haya leído mal un número).
  const clave = claveComprobante(factura);
  let revisar = '';
  if (clave) {
    const previa = enEstaVuelta.get(clave) ?? enLaPlanilla.get(clave);
    if (previa && mismoMonto(previa.monto, factura.monto)) {
      return { json: { ...contexto, estado: 'duplicada', factura, filaPrevia: previa.fila ?? 0 }, pairedItem: { item: i } };
    }
    if (previa) revisar = previa.fila ? `la de la fila ${previa.fila}` : 'otra que llegó recién';
    enEstaVuelta.set(clave, { monto: factura.monto, fila: 0 });
  }
  return { json: { ...contexto, estado, factura, revisar }, pairedItem: { item: i } };
});
