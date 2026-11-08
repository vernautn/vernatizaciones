// Prueba el código de los nodos Code con pagos y una planilla simulados.
//   node n8n/fuentes/conciliacion-mercadopago/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const DIA = 86400000;
const haceDias = (n) => new Date(Date.now() - n * DIA).toISOString();
const config = { cuenta: "111", destinatarios: "yo@empresa.com", empresa: "Ferretería Norte" };

const pago = (id, extra = {}) => ({
  id,
  status: "approved",
  operation_type: "regular_payment",
  collector_id: 111,
  payer: { id: 222, first_name: "Juan", last_name: "Pérez" },
  date_created: haceDias(2),
  date_approved: haceDias(2),
  transaction_amount: 10000,
  transaction_details: { net_received_amount: 9500 },
  money_release_status: "released",
  ...extra,
});

const planilla = (filas) => items({ values: filas });
const conciliar = (paginas, filas) =>
  correr("conciliar.js", {
    entrada: items(...paginas.map((results) => ({ results }))),
    nodos: { "Datos de la configuración": items(config), "Leer las ventas": planilla(filas) },
  })[0].json;

prueba("armar la búsqueda: los últimos 45 días", () => {
  const { desde } = correr("armar-busqueda.js")[0].json;
  const dias = (Date.now() - Date.parse(desde)) / DIA;
  assert.ok(dias > 44.9 && dias < 45.1);
});

prueba("conciliar: cobros que faltan, ventas devueltas, semana y plata por acreditar", () => {
  const r = conciliar(
    [
      [
        pago(1001), // está en la planilla
        pago(1002, { transaction_amount: 2500, transaction_details: { net_received_amount: 2397.5 }, money_release_status: "pending", money_release_date: new Date(Date.now() + 2 * DIA).toISOString() }), // falta
        pago(1003, { status: "refunded" }), // está y se devolvió
        pago(1004, { transaction_amount_refunded: 3000 }), // está, devolución parcial
        pago(1005, { date_approved: new Date(Date.now() - 600000).toISOString(), date_created: new Date(Date.now() - 600000).toISOString() }), // recién entró: no se reclama todavía
        pago(1006, { status: "pending", transaction_amount: 4000 }), // en espera
        pago(1007, { operation_type: "account_fund" }), // carga de saldo
        pago(1008, { collector_id: 999, payer: { id: 111 } }), // lo pagó la cuenta
        pago(1009, { date_created: haceDias(40), date_approved: haceDias(40) }), // fuera de los 30 días
      ],
      [pago(1001)], // repetido en otra página
    ],
    [["Fecha", "Cliente", "Monto", "N° de operación"], ["2026-11-01", "Juan", 10000, 1001], ["2026-11-01", "Ana", 10000, "1003"], ["x", "y", 1, "'1004"]],
  );
  assert.equal(r.asunto, "Conciliación de Mercado Pago: 3 diferencias para revisar");
  assert.match(r.texto, /1 cobro no está en tu planilla:\n• \d\d\/\d\d \d\d:\d\d · \$ 2\.500 · Juan Pérez · operación 1002/);
  assert.doesNotMatch(r.texto, /operación 1005|operación 1007|operación 1008|operación 1009/);
  assert.match(r.texto, /• Operación 1003 \(\$ 10\.000, Juan Pérez\): devuelto/);
  assert.match(r.texto, /• Operación 1004 \(\$ 10\.000, Juan Pérez\): devolución parcial de \$ 3\.000/);
  // En la semana cuentan 1001, 1002, 1004 (devolución parcial) y 1005; 1003 se devolvió y 1006 está pendiente.
  assert.match(r.texto, /Cobraste \$ 32\.500 en 4 pagos; Mercado Pago se quedó con \$ 1\.602,50 y te quedaron \$ 30\.897,50 netos\./);
  assert.match(r.texto, /Mercado Pago todavía te tiene que liberar \$ 2\.397,50 \(neto\):\n• \d\d\/\d\d\/\d{4}: \$ 2\.397,50/);
  assert.match(r.texto, /En espera de pago o en revisión: 1 pago por \$ 4\.000\./);
  assert.equal(r.resultado, "ok");
  assert.match(r.detalle, /^Revisamos 4 cobros de los últimos 30 días: 1 no está en tu planilla y 2 ventas cambiaron \(devoluciones o contracargos\)\. Por acreditar: \$ 2\.397,50\.$/);
});

prueba("conciliar: todo en orden", () => {
  const r = conciliar([[pago(1001)]], [["N° de operación"], [1001]]);
  assert.equal(r.asunto, "Conciliación de Mercado Pago: todo en orden");
  assert.match(r.texto, /El cobro de los últimos 30 días está en tu planilla\./);
  assert.match(r.texto, /No hay plata pendiente de acreditar\./);
  assert.match(r.detalle, /todo coincide con tu planilla/);
});

prueba("conciliar: sin N° de operación, cruza por fecha y monto (cada fila, una sola vez)", () => {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(Date.parse(haceDias(2))));
  const serial = (Date.parse(`${hoy}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / DIA + 0.7;
  const r = conciliar(
    [[pago(1001), pago(1002), pago(1003, { transaction_amount: 777 }), pago(1004, { status: "refunded" })]],
    [["Fecha", "Cliente", "Monto"], [serial, "Juan", 10000], [hoy, "Ana", "$ 10.000"]],
  );
  assert.match(r.texto, /la cruzamos por fecha y monto/);
  // 1001 y 1002 usan las dos filas de $ 10.000; 1003 ($ 777) no está; 1004 se devolvió y no ocupa fila.
  assert.match(r.texto, /1 cobro no está en tu planilla:\n• .*\$ 777 · Juan Pérez · operación 1003/);
  assert.doesNotMatch(r.texto, /operación 1001|operación 1002/);
  assert.match(r.detalle, /^Cruzado por fecha y monto\. Revisamos 3 cobros/);
});

prueba("conciliar: sin columnas para cruzar no inventa diferencias", () => {
  const r = conciliar([[pago(1001)]], [["Cliente", "Detalle"], ["Juan", "Mesa"]]);
  assert.equal(r.asunto, "Conciliación de Mercado Pago: todo en orden");
  assert.match(r.texto, /no tiene las columnas «N° de operación» ni «Fecha» y «Monto»/);
  assert.match(r.detalle, /no se pudo conciliar/);
});

prueba("conciliar: sin pagos", () => {
  const r = conciliar([[]], [["N° de operación"]]);
  assert.match(r.texto, /No hubo cobros en los últimos 30 días\./);
  assert.match(r.texto, /No cobraste por Mercado Pago\./);
});

terminar();
