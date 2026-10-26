// Prueba el código de los nodos Code con pagos de Mercado Pago simulados.
//   node n8n/fuentes/aviso-venta-grande/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = { cuenta: "111", montoMinimo: 100000, destinatarios: "yo@empresa.com", empresa: "Ferretería Norte" };
const nodos = { "Datos de la configuración": items(config) };
const pago = (id, monto, extra = {}) => ({
  id: String(id),
  aprobado: "2026-10-22T16:13:04.000-04:00",
  monto,
  tipo: "credit_card",
  cuotas: 3,
  descripcion: "Pedido online",
  items: [],
  cliente: "Martín Gómez",
  mail: "martin@ejemplo.com",
  ...extra,
});

prueba("ventas grandes: las que llegan al monto, o nada", () => {
  const encontrados = { pagos: [pago(1, 150000), pago(2, 99999), pago(3, 100000)] };
  const r = correr("ventas-grandes.js", { entrada: items(encontrados), nodos })[0].json;
  assert.equal(r.ids, "1,3");
  assert.deepEqual(correr("ventas-grandes.js", { entrada: items({ pagos: [pago(2, 5000)] }), nodos }), []);
});

prueba("un aviso por venta: solo las nuevas, con el detalle del pago en hora de Argentina", () => {
  const grandes = { pagos: [pago(1, 150000), pago(3, 100000, { cliente: "", descripcion: "", items: ["Taladro"], mail: "" })] };
  const avisos = correr("un-aviso-por-venta.js", {
    entrada: items({ nuevas: ["1", "3"] }),
    nodos: { ...nodos, "Ventas grandes": items(grandes) },
  }).map((i) => i.json);
  assert.equal(avisos.length, 2);
  assert.equal(avisos[0].asunto, "Entró un pago de $ 150.000 por Mercado Pago");
  assert.equal(
    avisos[0].texto,
    "Martín Gómez te pagó $ 150.000 por Mercado Pago el 22/10/2026 a las 17:13.\n\nMedio de pago: tarjeta de crédito en 3 cuotas.\nDetalle: Pedido online.\nMail del cliente: martin@ejemplo.com.\nOperación de Mercado Pago: 1.\n\nTe avisamos porque supera $ 100.000.",
  );
  assert.match(avisos[1].texto, /^Un cliente te pagó \$ 100\.000 [\s\S]*\nDetalle: Taladro\.\nOperación/);
});

prueba("resultado de los avisos", () => {
  const avisos = [
    { clave: "1", monto: "$ 150.000", cliente: "Martín Gómez" },
    { clave: "3", monto: "$ 100.000", cliente: "un cliente" },
  ];
  const r = correr("resultado-avisos.js", {
    entrada: items({ id: "x" }, { error: { message: "falló" } }),
    nodos: { "Un aviso por venta": items(...avisos) },
  })[0].json;
  assert.deepEqual(r, {
    resultado: "error",
    detalle: "Te avisamos de una venta grande: $ 150.000 de Martín Gómez. No pudimos avisarte de $ 100.000 de un cliente: lo volvemos a intentar.",
    claves: "1",
  });
});

terminar();
