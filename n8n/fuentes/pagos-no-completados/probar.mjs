// Prueba el código de los nodos Code con pagos de Mercado Pago simulados.
//   node n8n/fuentes/pagos-no-completados/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const MINUTO = 60000;
const hace = (minutos) => new Date(Date.now() - minutos * MINUTO).toISOString();
const dentroDe = (minutos) => new Date(Date.now() + minutos * MINUTO).toISOString();
const config = (extra = {}) => ({
  desde: 0,
  cuenta: "111",
  destinatarios: "yo@empresa.com",
  escribirAlCliente: "si",
  link: "https://empresa.com/pagar",
  textoRechazado: "Hola {cliente}:\n\nTu pago de {monto} no se pudo completar: {motivo}. Probá de nuevo: {link}\n\n{empresa}",
  textoPendiente: "Hola {cliente}:\n\nTu pago de {monto} vence el {vence}.\n\n{empresa}",
  empresa: "Ferretería Norte",
  ...extra,
});

const pago = (id, extra = {}) => ({
  id,
  status: "rejected",
  status_detail: "cc_rejected_insufficient_amount",
  operation_type: "regular_payment",
  collector_id: 111,
  payer: { id: 222, email: "juan@cliente.com", first_name: "Juan", last_name: "Pérez" },
  date_created: hace(60),
  transaction_amount: 15000,
  external_reference: "pedido-7",
  ...extra,
});

const analizar = (pagos, extra) =>
  correr("pagos-no-completados.js", {
    entrada: items({ results: pagos }),
    nodos: { "Datos de la configuración": items(config(extra)) },
  });

prueba("armar la búsqueda: los últimos 10 días, nunca antes de la activación", () => {
  const desde = (segundos) => correr("armar-busqueda.js", { nodos: { "Datos de la configuración": items({ desde: segundos }) } })[0].json.desde;
  const diez = (Date.now() - Date.parse(desde(0))) / 86400000;
  assert.ok(diez > 9.99 && diez < 10.01);
  const activada = Math.floor(Date.now() / 1000) - 3600;
  assert.equal(Date.parse(desde(activada)), activada * 1000);
});

prueba("rechazados: agrupa los intentos del mismo cliente y le escribe una vez", () => {
  const [{ json }] = analizar([pago(1, { date_created: hace(90) }), pago(2, { status_detail: "cc_rejected_call_for_authorize" })]);
  assert.equal(json.avisos.length, 1);
  const a = json.avisos[0];
  assert.equal(a.tipo, "rechazado");
  assert.match(a.linea, /^• Juan Pérez \(juan@cliente\.com\): \$ 15\.000, el banco pide autorizar el pago \(2 intentos\) · .* · operación 2$/);
  assert.equal(a.para, "juan@cliente.com");
  assert.match(a.clave, /^rech-222_pedido_7-\d{4}_\d\d_\d\d$/);
  assert.match(a.claveCliente, /^rechcli-/);
  assert.equal(a.texto, "Hola Juan Pérez:\n\nTu pago de $ 15.000 no se pudo completar: el banco pide autorizar el pago. Probá de nuevo: https://empresa.com/pagar\n\nFerretería Norte");
  assert.equal(json.ids, `${a.clave},${a.claveCliente}`);
});

prueba("rechazados: si después pagó, o si recién pasó, no avisa", () => {
  assert.deepEqual(analizar([pago(1), pago(2, { status: "approved", date_created: hace(50) })]), []);
  assert.deepEqual(analizar([pago(1, { date_created: hace(10) })]), [], "el cliente puede estar reintentando");
  assert.deepEqual(analizar([pago(1, { date_created: hace(5 * 24 * 60) })]), [], "más de 3 días");
});

prueba("rechazados: por seguridad o con mail de prueba, no se le escribe al cliente", () => {
  const [{ json: seguridad }] = analizar([pago(1, { status_detail: "cc_rejected_high_risk" })]);
  assert.equal(seguridad.avisos[0].para, "");
  assert.equal(seguridad.avisos[0].claveCliente, "");
  assert.match(seguridad.avisos[0].linea, /Mercado Pago lo rechazó por seguridad/);
  const [{ json: prueba }] = analizar([pago(1, { payer: { id: 9, email: "test_user_1@testuser.com" } })]);
  assert.equal(prueba.avisos[0].para, "");
  const [{ json: sinLink }] = analizar([pago(1, { payer: { id: 9, email: "ana@cliente.com" } })], { link: "" });
  assert.match(sinLink.avisos[0].texto, /no se pudo completar: la tarjeta no tenía saldo suficiente\. Probá de nuevo\.\n\nFerretería Norte$/);
  assert.match(sinLink.avisos[0].texto, /^Hola:/, "sin nombre, el saludo queda prolijo");
  const [{ json: sinPermiso }] = analizar([pago(1)], { escribirAlCliente: "" });
  assert.equal(sinPermiso.avisos[0].para, "");
  assert.equal(sinPermiso.ids, sinPermiso.avisos[0].clave);
});

prueba("pendientes: aviso para vos y recordatorio al cliente el día antes de que venza", () => {
  const [{ json }] = analizar([
    pago(5, { status: "pending", status_detail: "pending_waiting_payment", payment_type_id: "ticket", date_of_expiration: dentroDe(600) }),
    pago(6, { status: "in_process", status_detail: "pending_review_manual", payer: { id: 333, email: "ana@cliente.com" } }),
    pago(7, { status: "pending", status_detail: "pending_waiting_payment", date_of_expiration: dentroDe(3 * 24 * 60), payer: { id: 444, email: "luis@cliente.com" } }),
  ]);
  const [vence, revision, lejos] = json.avisos;
  assert.equal(vence.clave, "pend-5");
  assert.equal(vence.claveCliente, "pendrec-5");
  assert.match(vence.linea, /todavía no se pagó \(efectivo\); vence el \d\d\/\d\d\/\d{4} \d\d:\d\d · operación 5$/);
  assert.match(vence.texto, /^Hola Juan Pérez:\n\nTu pago de \$ 15\.000 vence el \d\d\/\d\d\/\d{4} \d\d:\d\d\./);
  assert.equal(revision.claveCliente, "", "en revisión no hay nada que recordarle");
  assert.match(revision.linea, /Mercado Pago lo está revisando/);
  assert.equal(lejos.claveCliente, "", "todavía faltan días");
});

prueba("solo los cobros de la cuenta; sin nada para avisar, termina", () => {
  assert.deepEqual(
    analizar([
      pago(1, { operation_type: "account_fund" }),
      pago(2, { collector_id: 999, payer: { id: 111 } }),
      pago(3, { status: "approved" }),
    ]),
    [],
  );
});

const [{ json: analisis }] = analizar([
  pago(1),
  pago(5, { status: "pending", status_detail: "pending_waiting_payment", date_of_expiration: dentroDe(600), payer: { id: 333, email: "ana@cliente.com", first_name: "Ana" } }),
]);
const quienes = (nuevas, extra) =>
  correr("a-quienes-escribirles.js", {
    entrada: items({ nuevas }),
    nodos: { "Pagos no completados": items(analisis), "Datos de la configuración": items(config(extra)) },
  });

prueba("a quiénes escribirles: el aviso con lo nuevo y los mails pendientes", () => {
  const [rech, pend] = analisis.avisos;
  const [{ json }] = quienes([rech.clave, rech.claveCliente, pend.clave, pend.claveCliente]);
  assert.equal(json.aviso.asunto, "1 pago rechazado y 1 pago pendiente en Mercado Pago");
  assert.match(json.aviso.texto, /Rechazados \(y el cliente no volvió a pagar\):\n• Juan Pérez/);
  assert.match(json.aviso.texto, /Pendientes \(efectivo o transferencia sin pagar, o en revisión\):\n• Ana/);
  assert.match(json.aviso.texto, /A los que tienen mail les escribimos/);
  assert.equal(json.clavesAviso, `${rech.clave},${pend.clave}`);
  assert.deepEqual(json.candidatos.map((c) => [c.clave, c.para]), [
    [rech.claveCliente, "juan@cliente.com"],
    [pend.claveCliente, "ana@cliente.com"],
  ]);
});

prueba("a quiénes escribirles: si ya te avisamos, solo quedan los mails que faltan", () => {
  const [, pend] = analisis.avisos;
  const [{ json }] = quienes([pend.claveCliente]);
  assert.equal(json.aviso, null);
  assert.equal(json.candidatos.length, 1);
  assert.deepEqual(quienes([]), []);
});

prueba("armar el detalle: claves solo de lo que salió", () => {
  const [{ json: plan }] = quienes(analisis.avisos.flatMap((a) => [a.clave, a.claveCliente]));
  const detalle = (nodos) => correr("armar-detalle.js", { nodos: { "A quiénes escribirles": items(plan), ...nodos } })[0].json;
  const bien = detalle({
    Avisarte: items({ id: "m1" }),
    "Resultado de los envíos": items({ enviados: [{ nombre: "Juan Pérez" }], fallidos: [{ nombre: "Ana" }], claves: plan.candidatos[0].clave }),
  });
  assert.equal(bien.resultado, "error");
  assert.equal(bien.detalle, "1 pago rechazado y 1 pago pendiente en Mercado Pago. Te avisamos. Les escribimos a Juan Pérez. No pudimos escribirle a Ana: lo volvemos a intentar.");
  assert.equal(bien.claves, `${plan.clavesAviso},${plan.candidatos[0].clave}`);
  const sinAviso = detalle({ Avisarte: items({ error: { message: "403" } }) });
  assert.equal(sinAviso.resultado, "error");
  assert.match(sinAviso.detalle, /No pudimos mandarte el aviso: lo volvemos a intentar\./);
  assert.equal(sinAviso.claves, "", "no se marca nada: se reintenta todo");
});

terminar();
