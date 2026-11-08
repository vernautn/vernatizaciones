// Un pedido por cada link que espera el pago: se busca en Mercado Pago por su
// referencia propia.
const { esperando } = $('Qué hacer').first().json;
return esperando.map((e) => ({ json: { fila: e.fila, ref: e.ref } }));
