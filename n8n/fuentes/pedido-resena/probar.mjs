// Prueba el código de los nodos Code con una planilla de ventas simulada.
//   node n8n/fuentes/pedido-resena/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  diasDespues: 3,
  link: "https://g.page/r/ferreteria/review",
  asunto: "¿Cómo te fue con tu compra, {cliente}?",
  texto: "Hola {cliente}:\n\n¿Nos dejás tu opinión?\n\n{link}\n\n{empresa}",
  empresa: "Ferretería Norte",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const serial = (iso) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000;
const planear = (values, cambios = {}) =>
  correr("a-quienes-escribirles.js", {
    entrada: items({ values }),
    nodos: { "Datos de la configuración": items({ ...config, ...cambios }) },
  })[0].json;

const planilla = [
  ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago", "Mail"],
  [serial(dia(-3)) + 0.7, "Ana López", "Taladro", 85000, "Mercado Pago", "ana@ejemplo.com"], // con hora
  [dia(-3), "Juan Pérez", "Tornillos", 3000, "Efectivo", "JUAN@ejemplo.com"],
  [dia(-3), "Juan Pérez", "Tarugos", 1200, "Efectivo", "juan@ejemplo.com"], // misma persona, un solo pedido
  [dia(-3), "Consumidor final", "Cinta", 900, "Efectivo", ""], // sin mail
  [dia(-2), "Otra Fecha", "Pintura", 20000, "Transferencia", "otra@ejemplo.com"],
];

prueba("a quiénes escribirles: compraron hace 3 días, una vez por cliente", () => {
  const plan = planear(planilla);
  assert.equal(plan.dia, dia(-3));
  assert.equal(plan.ventas, 4);
  assert.equal(plan.sinMail, 1);
  assert.deepEqual(plan.candidatos.map((c) => [c.para, c.clave]), [
    ["ana@ejemplo.com", "resena-ana_ejemplo_com"],
    ["juan@ejemplo.com", "resena-juan_ejemplo_com"],
  ]);
  assert.equal(plan.candidatos[0].asunto, "¿Cómo te fue con tu compra, Ana?");
  assert.equal(plan.candidatos[0].texto, "Hola Ana:\n\n¿Nos dejás tu opinión?\n\nhttps://g.page/r/ferreteria/review\n\nFerretería Norte");
});

prueba("a quiénes escribirles: sin link no queda un hueco; sin columna Mail avisa", () => {
  const plan = planear(planilla, { link: "" });
  assert.equal(plan.candidatos[0].texto, "Hola Ana:\n\n¿Nos dejás tu opinión?\n\nFerretería Norte");
  assert.throws(() => planear([["Fecha", "Cliente"], [dia(-3), "Ana"]]), /^Error: vz: .*columna «Mail»/);
});

prueba("armar el detalle", () => {
  const plan = planear(planilla);
  const detalle = (p, r) =>
    correr("armar-detalle.js", {
      nodos: { "A quiénes escribirles": items(p), ...(r ? { "Resultado de los envíos": items(r) } : {}) },
    })[0].json;
  const fecha = dia(-3).split("-").reverse().join("/");
  assert.equal(
    detalle(plan, { enviados: plan.candidatos, fallidos: [], claves: plan.ids }).detalle,
    `Le pedimos su opinión a Ana López, Juan Pérez (compras del ${fecha}). 1 venta no tiene el mail del cliente.`,
  );
  assert.equal(detalle({ ...plan, ventas: 0, candidatos: [] }).detalle, `No hubo ventas del ${fecha} en tu planilla: hoy no hay a quién pedirle una reseña.`);
});

terminar();
