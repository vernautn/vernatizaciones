// Lo que leyó la IA, revisado. estado: «ok» (se carga), «saltear» (no es una
// factura) o «ilegible». No tira errores: cada factura se resuelve sola.
const { pedido, ...contexto } = $('Preparar el PDF').item.json;

const candidato = $json.candidates?.[0];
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

const texto = (valor) => String(valor ?? '').trim();
const fecha = (valor) => (/^\d{4}-\d{2}-\d{2}$/.test(texto(valor)) ? texto(valor) : '');
const total = Number(leido?.total);

let estado = 'ok';
if (!leido || typeof leido !== 'object') estado = 'ilegible';
else if (leido.esComprobante === false) estado = 'saltear';
else if (!texto(leido.proveedor) || leido.total === null || !Number.isFinite(total)) estado = 'ilegible';

// Las notas de crédito restan.
const notaDeCredito = /cr[eé]dito/i.test(texto(leido?.tipo));

return {
  json: {
    ...contexto,
    estado,
    factura:
      estado === 'ok'
        ? {
            proveedor: texto(leido.proveedor).slice(0, 200),
            cuit: texto(leido.cuit).replace(/\D/g, ''),
            comprobante: [texto(leido.tipo), texto(leido.numero)].filter(Boolean).join(' ').slice(0, 100),
            fecha: fecha(leido.fecha),
            vencimiento: fecha(leido.vencimiento),
            monto: notaDeCredito ? -Math.abs(total) : total,
            moneda: texto(leido.moneda).toUpperCase() || 'ARS',
          }
        : null,
  },
};
