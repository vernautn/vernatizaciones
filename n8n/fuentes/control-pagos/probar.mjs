// Prueba el código de los nodos Code con pagos de Mercado Pago simulados.
//   node n8n/fuentes/control-pagos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const MINUTO = 60000;
const hace = (minutos) => new Date(Date.now() - minutos * MINUTO).toISOString();
const config = { desde: 0, cuenta: "111", intentos: 3, destinatarios: "yo@empresa.com", empresa: "Ferretería Norte" };

const pago = (id, extra = {}) => ({
  id,
  status: "approved",
  operation_type: "regular_payment",
  collector_id: 111,
  payer: { id: 222, email: "juan@cliente.com", first_name: "Juan", last_name: "Pérez" },
  date_created: hace(100),
  transaction_amount: 15000,
  external_reference: "",
  card: { first_six_digits: "450995", last_four_digits: "3704" },
  ...extra,
});

const revisar = (recientes, contracargos = [], reclamos = []) =>
  correr("que-revisar.js", {
    nodos: {
      "Datos de la configuración": items(config),
      "Buscar los pagos": items({ results: recientes }),
      "Buscar los contracargos": items({ results: contracargos }),
      "Buscar los reclamos": items({ results: reclamos }),
    },
  });
const tipos = (resultado) => (resultado[0]?.json.avisos ?? []).map((a) => a.tipo);

prueba("armar la búsqueda: 3 días de pagos y 30 de reclamos, nunca antes de la activación", () => {
  const { desde, desdeReclamos } = correr("armar-busqueda.js", { nodos: { "Datos de la configuración": items({ desde: 0 }) } })[0].json;
  assert.ok(Math.abs(Date.now() - Date.parse(desde) - 3 * 86400000) < 5000);
  assert.ok(Math.abs(Date.now() - Date.parse(desdeReclamos) - 30 * 86400000) < 5000);
  const activada = Math.floor(Date.now() / 1000) - 600;
  const r = correr("armar-busqueda.js", { nodos: { "Datos de la configuración": items({ desde: activada }) } })[0].json;
  assert.equal(Date.parse(r.desdeReclamos), activada * 1000);
});

prueba("duplicados: misma compra, o sin referencia con menos de una hora", () => {
  const [{ json }] = revisar([pago(1), pago(2, { date_created: hace(70) })]);
  assert.deepEqual(tipos([{ json }]), ["duplicado"]);
  assert.equal(json.avisos[0].clave, "dup-1-2");
  assert.match(json.avisos[0].linea, /^• Juan Pérez pagó 2 veces \$ 15\.000: operaciones 1 \(.*\), 2 \(.*\)\. Si fue un error, devolvele el pago de más\.$/);
  const [{ json: porRef }] = revisar([pago(1, { external_reference: "p-9" }), pago(2, { external_reference: "p-9", date_created: hace(2000) })]);
  assert.match(porRef.avisos[0].linea, /por la compra p-9/);
  assert.deepEqual(revisar([pago(1), pago(2, { date_created: hace(300) })]), [], "más de una hora sin referencia: dos compras");
  assert.deepEqual(revisar([pago(1, { external_reference: "a" }), pago(2, { external_reference: "b", date_created: hace(95) })]), [], "compras distintas");
  assert.deepEqual(revisar([pago(1), pago(2, { transaction_amount: 9000 })]), [], "montos distintos");
});

prueba("contracargos y reclamos, también los de pagos viejos", () => {
  const [{ json }] = revisar([], [pago(7, { status: "charged_back", date_created: hace(20 * 24 * 60) })], [pago(8, { status: "in_mediation" })]);
  assert.deepEqual(tipos([{ json }]), ["contracargo", "reclamo"]);
  assert.equal(json.avisos[0].clave, "cb-7");
  assert.match(json.avisos[0].linea, /Contracargo de Juan Pérez por \$ 15\.000 \(operación 7/);
  assert.match(json.avisos[1].linea, /Reclamo de Juan Pérez .*respondelo en Mercado Pago/);
});

prueba("posible fraude: aprobado después de varios rechazos, rechazos por seguridad y muchas tarjetas", () => {
  const rechazo = (id, minutos, extra = {}) => pago(id, { status: "rejected", date_created: hace(minutos), ...extra });
  const [{ json }] = revisar([
    rechazo(1, 50, { card: { first_six_digits: "1", last_four_digits: "1111" } }),
    rechazo(2, 45, { card: { first_six_digits: "2", last_four_digits: "2222" } }),
    rechazo(3, 40, { card: { first_six_digits: "3", last_four_digits: "3333" } }),
    pago(4, { date_created: hace(35) }),
  ]);
  const fraudes = json.avisos.filter((a) => a.tipo === "fraude");
  assert.match(fraudes[0].linea, /pagó \$ 15\.000 \(operación 4, .*\) después de 3 intentos rechazados con 4 tarjetas distintas\./);
  assert.match(fraudes[1].linea, /intentó pagar con 4 tarjetas distintas en el último día/);
  // Dos intentos no alcanzan (el mínimo es 3).
  assert.deepEqual(revisar([rechazo(1, 50), rechazo(2, 45), pago(4, { date_created: hace(35) })]), []);
  const [{ json: seguridad }] = revisar([
    rechazo(1, 50, { status_detail: "cc_rejected_high_risk" }),
    rechazo(2, 45, { status_detail: "cc_rejected_blacklist" }),
  ]);
  assert.match(seguridad.avisos[0].linea, /Mercado Pago rechazó por seguridad 2 intentos de Juan Pérez/);
});

prueba("solo los cobros de la cuenta; sin nada, termina", () => {
  assert.deepEqual(revisar([pago(1)]), []);
  assert.deepEqual(revisar([pago(1, { operation_type: "account_fund" }), pago(2, { operation_type: "account_fund", date_created: hace(95) })]), []);
  assert.deepEqual(revisar([], [pago(7, { status: "charged_back", collector_id: 999, payer: { id: 111 } })]), []);
});

prueba("qué avisar: un mail por tema, solo con lo nuevo", () => {
  const plan = revisar(
    [pago(1), pago(2, { date_created: hace(70) })],
    [pago(7, { status: "charged_back" })],
  )[0].json;
  const avisar = (nuevas) =>
    correr("que-avisar.js", {
      entrada: items({ nuevas }),
      nodos: { "Qué revisar": items(plan), "Datos de la configuración": items(config) },
    });
  const [{ json }] = avisar(["dup-1-2", "cb-7"]);
  assert.equal(json.asunto, "Mercado Pago: 1 contracargo y 1 pago duplicado");
  assert.match(json.texto, /Contracargos \(Mercado Pago ya te descontó la plata\):\n• Contracargo de Juan Pérez/);
  assert.match(json.texto, /Pagos que parecen duplicados:\n• Juan Pérez pagó 2 veces/);
  assert.equal(json.detalle, "1 contracargo y 1 pago duplicado. Te avisamos.");
  assert.equal(json.claves, "dup-1-2,cb-7");
  assert.equal(avisar(["cb-7"])[0].json.asunto, "Mercado Pago: 1 contracargo");
  assert.deepEqual(avisar([]), []);
});

terminar();
