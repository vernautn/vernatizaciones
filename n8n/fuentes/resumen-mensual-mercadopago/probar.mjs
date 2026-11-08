// Prueba el código de los nodos Code con pagos de Mercado Pago simulados.
//   node n8n/fuentes/resumen-mensual-mercadopago/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = { cuenta: "111", destinatarios: "yo@empresa.com", empresa: "Ferretería Norte" };

prueba("armar el período: el mes pasado entero, en hora de Argentina", () => {
  const p = correr("armar-periodo.js")[0].json;
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const [anio, mes] = hoy.split("-").map(Number);
  const esperado = mes === 1 ? `${anio - 1}-12` : `${anio}-${String(mes - 1).padStart(2, "0")}`;
  assert.ok(p.desde.startsWith(`${esperado}-01T00:00:00.000-03:00`));
  assert.match(p.hasta, new RegExp(`^${esperado}-(28|29|30|31)T23:59:59\\.999-03:00$`));
  assert.match(p.mes, /^[a-z]+ de \d{4}$/);
});

const pago = (id, extra = {}) => ({
  id,
  status: "approved",
  operation_type: "regular_payment",
  collector_id: 111,
  payer: { id: 222 },
  date_approved: "2026-09-12T15:00:00.000-04:00",
  transaction_amount: 10000,
  transaction_details: { net_received_amount: 9400 },
  payment_type_id: "account_money",
  ...extra,
});
const nodos = {
  "Datos de la configuración": items(config),
  "Armar el período": items({ mes: "septiembre de 2026" }),
};
const calcular = (...paginas) =>
  correr("calcular-resumen.js", { entrada: items(...paginas.map((results) => ({ results }))), nodos })[0].json;

prueba("calcular el resumen: bruto, comisiones, neto, mejor día, medios y devoluciones", () => {
  const r = calcular(
    [
      pago(1),
      pago(2, { payment_type_id: "credit_card", transaction_amount: 30000, transaction_details: { net_received_amount: 27000 }, date_approved: "2026-09-19T11:00:00.000-04:00" }),
      pago(3, { status: "refunded", transaction_amount_refunded: 5000 }),
      pago(4, { operation_type: "account_fund" }), // carga de saldo
      pago(5, { collector_id: 999, payer: { id: 111 } }), // lo pagó la cuenta
    ],
    [pago(1)], // repetido en otra página
  );
  assert.equal(r.asunto, "Tu mes en Mercado Pago: $ 40.000 cobrados (septiembre de 2026)");
  assert.match(r.texto, /Cobraste \$ 40\.000 en 2 pagos \(ticket promedio \$ 20\.000\)\./);
  assert.match(r.texto, /se quedó con \$ 3\.600 en comisiones y retenciones \(9,0%\): te quedaron \$ 36\.400 netos\./);
  assert.match(r.texto, /El mejor día fue el sábado 19\/09, con \$ 30\.000\./);
  assert.match(r.texto, /Por medio de pago: tarjeta de crédito 75% · dinero en cuenta 25%\./);
  assert.match(r.texto, /Comisiones por medio de pago: tarjeta de crédito \$ 3\.000 \(10,0%\) · dinero en cuenta \$ 600 \(6,0%\)\./);
  assert.match(r.texto, /Devoluciones: 1 pago por \$ 5\.000\./);
  assert.equal(r.detalle, "Resumen de septiembre de 2026 enviado: $ 40.000 en 2 pagos ($ 36.400 netos).");
});

prueba("calcular el resumen: un mes sin cobros", () => {
  const r = calcular([]);
  assert.equal(r.asunto, "Tu mes en Mercado Pago: sin cobros (septiembre de 2026)");
  assert.match(r.texto, /En septiembre de 2026 no cobraste por Mercado Pago\./);
});

terminar();
