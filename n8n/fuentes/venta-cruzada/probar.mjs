// Prueba el código de los nodos Code con una planilla de ventas simulada.
//   node n8n/fuentes/venta-cruzada/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = { planilla: "P1", gid: "", destinatarios: "yo@empresa.com", empresa: "Pet Shop Sur" };
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const ideas = (filas) =>
  correr("ideas.js", { entrada: items({ values: filas }), nodos: { "Datos de la configuración": items(config) } })[0].json;

const venta = (n, cliente, producto, monto, mail) => [dia(n), cliente, producto, monto, mail];
const planilla = [
  ["Fecha", "Cliente", "Producto", "Monto", "Mail"],
  // Los que compran alimento suelen comprar pipeta (3 de 4).
  venta(-10, "Ana", "Alimento", 30000, "ana@ejemplo.com"),
  venta(-9, "Ana", "Pipeta", 5000, "ana@ejemplo.com"),
  venta(-20, "Rosa", "Alimento", 30000, "rosa@ejemplo.com"),
  venta(-19, "Rosa", "2 Pipeta", 10000, "rosa@ejemplo.com"),
  venta(-30, "Tomás", "Alimento", 30000, "tomas@ejemplo.com"),
  venta(-29, "Tomás", "Pipeta", 5000, "tomas@ejemplo.com"),
  venta(-5, "Juan", "Alimento", 60000, "juan@ejemplo.com"), // Juan compra alimento y nunca pipeta: idea
  venta(-400, "Viejo", "Correa", 1000, "viejo@ejemplo.com"), // más de un año: no cuenta
];

prueba("ideas: a quién ofrecerle qué, con el porqué", () => {
  const r = ideas(planilla);
  assert.equal(r.hayIdeas, true);
  assert.equal(r.asunto, "Ideas de venta cruzada: 1 cliente para ofrecerle algo más");
  assert.match(r.texto, /• Juan \(juan@ejemplo\.com\): Pipeta \(de los que compran Alimento, el 75% también lo compra\)\./);
  assert.match(r.texto, /Productos que más se compran juntos:\n• Alimento y Pipeta: 3 clientes/);
  assert.doesNotMatch(r.texto, /Correa/);
  assert.equal(r.detalle, "Te mandamos ideas de venta cruzada para 1 cliente (2 combinaciones de productos que se compran juntos).");
});

prueba("ideas: sin compras repetidas no inventa nada", () => {
  const r = ideas([["Fecha", "Cliente", "Producto", "Monto"], venta(-1, "Ana", "Alimento", 1, ""), venta(-2, "Rosa", "Pipeta", 1, "")]);
  assert.equal(r.hayIdeas, false);
  assert.match(r.detalle, /todavía no hay productos que los mismos clientes compren juntos/);
});

prueba("ideas: sin columna de producto, pide sumarla", () => {
  assert.throws(() => ideas([["Fecha", "Cliente", "Monto"], [dia(-1), "Ana", 10]]), /^Error: vz: En tu planilla de ventas falta la columna «Producto» o «Detalle»/);
});

terminar();
