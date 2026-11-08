// Prueba el código de los nodos Code con suscripciones y cobros simulados.
//   node n8n/fuentes/suscripciones-mercadopago/probar.mjs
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
  textoCliente: "Hola:\n\nNo pudimos cobrar {monto} de «{suscripcion}»: {motivo}.\n\n{empresa}",
  empresa: "Gimnasio Norte",
};
const DESDE = "2026-11-01T00:00:00.000Z";

const suscripcion = (id, extra = {}) => ({
  id,
  collector_id: 111,
  payer_email: "ana@cliente.com",
  reason: "Plan mensual",
  status: "authorized",
  date_created: "2026-11-03T10:00:00.000-03:00",
  last_modified: "2026-11-03T10:00:00.000-03:00",
  auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: 15000 },
  ...extra,
});
const cobro = (id, extra = {}) => ({
  id,
  status: "rejected",
  status_detail: "cc_rejected_insufficient_amount",
  operation_type: "recurring_payment",
  collector_id: 111,
  payer: { email: "luis@cliente.com" },
  description: "Plan mensual",
  transaction_amount: 15000,
  date_created: "2026-11-05T09:00:00.000-03:00",
  ...extra,
});

const novedades = (subs, cobros, extra = {}) =>
  correr("novedades.js", {
    nodos: {
      "Datos de la configuración": items({ ...config, ...extra }),
      "Armar la búsqueda": items({ desde: DESDE }),
      "Buscar las suscripciones": items({ results: subs }),
      "Buscar los cobros rechazados": items({ results: cobros }),
    },
  });

prueba("armar la búsqueda: 7 días, nunca antes de la activación", () => {
  const d = correr("armar-busqueda.js", { nodos: { "Datos de la configuración": items({ desde: 0 }) } })[0].json.desde;
  assert.ok(Math.abs(Date.now() - Date.parse(d) - 7 * 86400000) < 5000);
});

prueba("novedades: altas, bajas, pausas y cobros rechazados desde la activación", () => {
  const [{ json }] = novedades(
    [
      suscripcion("s1"), // alta
      suscripcion("s2", { status: "cancelled", date_created: "2026-09-01T10:00:00.000-03:00", last_modified: "2026-11-04T10:00:00.000-03:00", payer_email: "juan@cliente.com" }),
      suscripcion("s3", { status: "paused", date_created: "2026-09-01T10:00:00.000-03:00", last_modified: "2026-11-04T12:00:00.000-03:00", auto_recurring: { frequency: 3, frequency_type: "months", transaction_amount: 40000 } }),
      suscripcion("s4", { date_created: "2026-09-01T10:00:00.000-03:00" }), // vieja, sin cambios
      suscripcion("s5", { collector_id: 999 }), // de otra cuenta
    ],
    [cobro(91), cobro(92, { operation_type: "regular_payment" }), cobro(93, { date_created: "2026-10-20T09:00:00.000-03:00" })],
  );
  assert.deepEqual(json.novedades.map((n) => [n.tipo, n.clave]), [
    ["alta", "sus_alta-s1"],
    ["baja", "sus_baja-s2"],
    ["pausa", "sus_pausa-s3-2026_11_04"],
    ["cobro", "sus_cobro-91"],
  ]);
  assert.equal(json.novedades[0].linea, "• ana@cliente.com se suscribió a «Plan mensual» ($ 15.000 por mes).");
  assert.equal(json.novedades[2].linea, "• ana@cliente.com pausó «Plan mensual» ($ 40.000 cada 3 meses).");
  const c = json.novedades[3];
  assert.match(c.linea, /^• No se pudo cobrar \$ 15\.000 a luis@cliente\.com por «Plan mensual»: la tarjeta no tenía saldo suficiente \(05\/11\/2026 09:00, operación 91\)\. Mercado Pago lo vuelve a intentar solo\.$/);
  assert.equal(c.para, "luis@cliente.com");
  assert.equal(c.claveCliente, "sus_cobrocli-91");
  assert.equal(c.texto, "Hola:\n\nNo pudimos cobrar $ 15.000 de «Plan mensual»: la tarjeta no tenía saldo suficiente.\n\nGimnasio Norte");
  assert.equal(json.ids, "sus_alta-s1,sus_baja-s2,sus_pausa-s3-2026_11_04,sus_cobro-91,sus_cobrocli-91");
});

prueba("novedades: sin nada nuevo termina, y sin permiso no se le escribe al suscriptor", () => {
  assert.deepEqual(novedades([suscripcion("s4", { date_created: "2026-09-01T10:00:00.000-03:00" })], []), []);
  const [{ json }] = novedades([], [cobro(91)], { escribirAlCliente: "" });
  assert.equal(json.novedades[0].para, "");
  assert.equal(json.ids, "sus_cobro-91");
});

prueba("a quiénes escribirles y el detalle", () => {
  const [{ json: plan }] = novedades([suscripcion("s1")], [cobro(91)]);
  const [{ json }] = correr("a-quienes-escribirles.js", {
    entrada: items({ nuevas: ["sus_alta-s1", "sus_cobro-91", "sus_cobrocli-91"] }),
    nodos: { Novedades: items(plan), "Datos de la configuración": items(config) },
  });
  assert.equal(json.aviso.asunto, "Suscripciones: 1 cobro rechazado y 1 alta");
  assert.match(json.aviso.texto, /Cobros que no se pudieron hacer:\n• No se pudo cobrar[\s\S]*Altas:\n• ana@cliente\.com se suscribió/);
  assert.deepEqual(json.candidatos.map((c) => c.clave), ["sus_cobrocli-91"]);
  const detalle = correr("armar-detalle.js", {
    nodos: {
      "A quiénes escribirles": items(json),
      Avisarte: items({ id: "m" }),
      "Resultado de los envíos": items({ enviados: [{ nombre: "luis@cliente.com" }], fallidos: [], claves: "sus_cobrocli-91" }),
    },
  })[0].json;
  assert.deepEqual(detalle, {
    resultado: "ok",
    detalle: "Suscripciones: 1 cobro rechazado y 1 alta. Te avisamos. Les escribimos a luis@cliente.com.",
    claves: "sus_alta-s1,sus_cobro-91,sus_cobrocli-91",
  });
});

terminar();
