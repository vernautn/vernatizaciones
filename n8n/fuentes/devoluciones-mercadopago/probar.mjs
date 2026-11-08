// Prueba el código de los nodos Code con pedidos y pagos simulados.
//   node n8n/fuentes/devoluciones-mercadopago/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  desde: 0,
  cuenta: "111",
  destinatarios: "yo@empresa.com",
  escribirAlCliente: "si",
  textoCliente: "Hola {cliente}:\n\nTe devolvimos {monto} de tu pago {operacion}.\n\n{empresa}",
  empresa: "Ferretería Norte",
};
const CLAVE = "3fa69123-2926-469f-bf18-4e60da3845a1";

const pago = (extra = {}) => ({
  id: 184549317391,
  status: "approved",
  collector_id: 111,
  payer: { id: 222, email: "juan@cliente.com", first_name: "Juan", last_name: "Pérez" },
  date_created: "2026-10-22T16:13:03.000-04:00",
  date_approved: "2026-10-22T16:13:03.000-04:00",
  transaction_amount: 2500,
  transaction_amount_refunded: 0,
  payment_type_id: "credit_card",
  installments: 1,
  description: "Pedido de prueba",
  ...extra,
});

const pide = (body) => correr("que-pide-la-web.js", { nodos: { "Ejecutar ahora": items({ body, headers: {} }) } })[0].json;

prueba("qué pide la web: ver o devolver, con datos limpios", () => {
  assert.deepEqual(pide({ accion: "ver", pago: "184549317391" }), { accion: "ver", aMano: true, pago: "184549317391", monto: 0, clave: "" });
  assert.deepEqual(pide({ accion: "devolver", pago: "1", monto: "100.456", clave: CLAVE }), { accion: "devolver", aMano: true, pago: "1", monto: 100.46, clave: CLAVE });
  assert.equal(pide({ accion: "borrar todo", pago: "1" }).accion, "", "solo ver o devolver");
  assert.equal(pide({ accion: "ver", pago: "1; DROP" }).pago, "", "el número de operación son solo dígitos");
  assert.equal(pide({ accion: "devolver", pago: "1", clave: "x" }).clave, "");
  assert.deepEqual(pide({}), { accion: "", aMano: true, pago: "", monto: 0, clave: "" }, "Probar ahora");
  assert.deepEqual(correr("que-pide-la-web.js")[0].json, { accion: "", aMano: false }, "por horario");
});

const revisar = (p, pedido) =>
  correr("revisar-el-pago.js", {
    entrada: items(p),
    nodos: { "Qué pide la web": items(pedido), "Datos de la configuración": items(config) },
  })[0].json;

prueba("revisar el pago: lo muestra con lo que se puede devolver", () => {
  const r = revisar(pago({ transaction_amount_refunded: 500 }), { accion: "ver" });
  assert.equal(r.devolver, false);
  assert.equal(r.respuesta.ok, true);
  assert.deepEqual(
    { ...r.respuesta.pago, fecha: undefined },
    {
      id: "184549317391",
      estado: "approved",
      monto: 2500,
      devuelto: 500,
      devolvible: 2000,
      cliente: "Juan Pérez",
      mail: "juan@cliente.com",
      fecha: undefined,
      medio: "tarjeta de crédito",
      descripcion: "Pedido de prueba",
    },
  );
  assert.match(r.respuesta.pago.fecha, /^22\/10\/2026 17:13$/);
});

prueba("revisar el pago: solo cobros aprobados de esta cuenta, hasta lo que queda", () => {
  assert.match(revisar({ error: { message: "404" } }, { accion: "ver" }).respuesta.motivo, /No encontramos ese pago/);
  assert.match(revisar(pago({ collector_id: 999 }), { accion: "ver" }).respuesta.motivo, /No encontramos ese pago/, "no dice de quién es");
  assert.equal(revisar(pago({ status: "refunded", transaction_amount_refunded: 2500 }), { accion: "ver" }).respuesta.motivo, "Ese pago ya se devolvió entero.");
  assert.equal(revisar(pago({ status: "pending" }), { accion: "ver" }).respuesta.motivo, "Ese pago no se puede devolver: está pendiente.");
  const demasiado = revisar(pago(), { accion: "devolver", monto: 3000, clave: CLAVE });
  assert.equal(demasiado.devolver, false);
  assert.equal(demasiado.respuesta.motivo, "De este pago se puede devolver hasta $ 2.500.");
  assert.equal(revisar(pago(), { accion: "devolver", monto: 100, clave: "" }).devolver, false, "sin clave no se devuelve");
  assert.equal(revisar(pago(), { accion: "devolver", monto: 0, clave: CLAVE }).devolver, false);
  const bien = revisar(pago(), { accion: "devolver", monto: 100, clave: CLAVE });
  assert.equal(bien.devolver, true);
  assert.deepEqual([bien.pago, bien.monto, bien.clave], ["184549317391", 100, CLAVE]);
});

prueba("resultado de la devolución: lo que hizo Mercado Pago o por qué no", () => {
  const revisado = items({ devolver: true, monto: 100, resumen: { id: "1" } });
  const bien = correr("resultado-devolucion.js", { entrada: items({ id: 98765, amount: 100, status: "approved" }), nodos: { "Revisar el pago": revisado } })[0].json;
  assert.deepEqual(bien, { ok: true, devolucion: { id: "98765", monto: 100, estado: "approved" }, pago: { id: "1" } });
  const mal = correr("resultado-devolucion.js", {
    entrada: items({ error: { message: "400 - Bad request", description: "The payment cannot be refunded" } }),
    nodos: { "Revisar el pago": revisado },
  })[0].json;
  assert.equal(mal.ok, false);
  assert.equal(mal.motivo, "Mercado Pago no hizo la devolución (400 - Bad request · The payment cannot be refunded).");
});

const nuevas = (pagos, extra = {}) =>
  correr("devoluciones-nuevas.js", {
    entrada: items({ results: pagos }),
    nodos: {
      "Datos de la configuración": items({ ...config, ...extra }),
      "Armar la búsqueda": items({ desde: "2026-11-01T00:00:00.000Z" }),
    },
  });

prueba("devoluciones nuevas: una por devolución, desde la activación", () => {
  const [{ json }] = nuevas([
    pago({
      transaction_amount_refunded: 600,
      refunds: [
        { id: 7001, amount: 100, date_created: "2026-10-30T10:00:00.000-03:00" }, // antes de activarla
        { id: 7002, amount: 500, date_created: "2026-11-05T10:00:00.000-03:00" },
      ],
    }),
    pago({ id: 2, status: "refunded", transaction_amount_refunded: 2500, refunds: [], date_last_updated: "2026-11-06T09:00:00.000-03:00", payer: { id: 9, email: "test_user_1@testuser.com" } }),
    pago({ id: 3 }), // sin devoluciones
    pago({ id: 4, collector_id: 999, transaction_amount_refunded: 100, refunds: [{ id: 1, amount: 100, date_created: "2026-11-05T10:00:00.000-03:00" }] }),
  ]);
  assert.deepEqual(json.devoluciones.map((d) => [d.clave, d.claveCliente, d.para]), [
    ["dev-7002", "devcli-7002", "juan@cliente.com"],
    ["dev-2-2500", "", ""],
  ]);
  assert.match(json.devoluciones[0].linea, /^• \$ 500 a Juan Pérez \(operación 184549317391, devolución parcial de un pago de \$ 2\.500\), el 05\/11\/2026 10:00$/);
  assert.match(json.devoluciones[1].linea, /el pago entero/);
  assert.equal(json.devoluciones[0].texto, "Hola Juan Pérez:\n\nTe devolvimos $ 500 de tu pago 184549317391.\n\nFerretería Norte");
  assert.equal(json.ids, "dev-7002,devcli-7002,dev-2-2500");
  assert.deepEqual(nuevas([pago({ id: 3 })]), []);
  assert.equal(nuevas([pago({ transaction_amount_refunded: 500, refunds: [{ id: 7002, amount: 500, date_created: "2026-11-05T10:00:00.000-03:00" }] })], { escribirAlCliente: "" })[0].json.devoluciones[0].para, "");
});

prueba("a quiénes escribirles y el detalle", () => {
  const [{ json: plan }] = nuevas([
    pago({ transaction_amount_refunded: 500, refunds: [{ id: 7002, amount: 500, date_created: "2026-11-05T10:00:00.000-03:00" }] }),
  ]);
  const [{ json }] = correr("a-quienes-escribirles.js", {
    entrada: items({ nuevas: ["dev-7002", "devcli-7002"] }),
    nodos: { "Devoluciones nuevas": items(plan), "Datos de la configuración": items(config) },
  });
  assert.equal(json.aviso.asunto, "1 devolución en Mercado Pago");
  assert.match(json.aviso.texto, /• \$ 500 a Juan Pérez/);
  assert.deepEqual(json.candidatos.map((c) => c.clave), ["devcli-7002"]);
  const detalle = correr("armar-detalle.js", {
    nodos: {
      "A quiénes escribirles": items(json),
      Avisarte: items({ id: "m" }),
      "Resultado de los envíos": items({ enviados: [{ nombre: "Juan Pérez" }], fallidos: [], claves: "devcli-7002" }),
    },
  })[0].json;
  assert.deepEqual(detalle, {
    resultado: "ok",
    detalle: "1 devolución en Mercado Pago. Te avisamos. Les avisamos a Juan Pérez.",
    claves: "dev-7002,devcli-7002",
  });
});

terminar();
