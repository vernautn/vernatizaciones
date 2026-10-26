// Prueba el código de los nodos Code con una planilla de ventas simulada.
//   node n8n/fuentes/reporte-semanal-ventas/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = { planilla: "P1", gid: "", destinatarios: "yo@empresa.com", empresa: "Ferretería Norte" };
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n, desde = hoy) => {
  const d = new Date(`${desde}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
// El lunes de la semana pasada.
const lunesEsta = dia(-((new Date(`${hoy}T12:00:00Z`).getUTCDay() + 6) % 7));
const lunes = dia(-7, lunesEsta);
const serial = (iso) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000;

const planilla = [
  ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago"],
  [serial(lunes) + 0.4, "Ana López", "Taladro", 85000, "Mercado Pago · tarjeta de crédito en 3 cuotas"],
  [dia(4, lunes), "Juan Pérez", "Tornillos", 15000, "Efectivo"],
  [dia(4, lunes), "Consumidor final", "Taladro", 85000, "Mercado Pago · dinero en cuenta"],
  [dia(6, lunes), "Ana López", "Pintura", 15000, "Transferencia"],
  [dia(-3, lunes), "Semana anterior", "Cinta", 100000, "Efectivo"],
  [dia(-10, lunes), "Muy viejo", "Clavos", 999999, "Efectivo"],
  [lunesEsta, "Esta semana", "Clavos", 777777, "Efectivo"],
];
const calcular = (values) => correr("calcular-semana.js", { entrada: items({ values }) })[0].json.datos;

prueba("calcular la semana: lunes a domingo pasados contra la anterior", () => {
  const d = calcular(planilla);
  const fecha = (iso) => iso.split("-").reverse().join("/");
  assert.equal(d.semana, `del ${fecha(lunes)} al ${fecha(dia(6, lunes))}`);
  assert.deepEqual([d.total, d.cantidad, d.ticket], [200000, 4, 50000]);
  assert.deepEqual(d.anterior, { total: 100000, cantidad: 1 });
  assert.equal(d.variacion, 100);
  assert.deepEqual(d.mejorDia, { dia: `viernes ${fecha(dia(4, lunes)).slice(0, 5)}`, total: 100000 });
  assert.deepEqual(d.masVendido[0], { nombre: "Taladro", total: 170000 });
  assert.deepEqual(d.mejoresClientes.map((c) => c.nombre), ["Ana López", "Juan Pérez"]);
  assert.deepEqual(d.medios[0], { nombre: "Mercado Pago", total: 170000, porcentaje: 85 });
  assert.throws(() => calcular([["Fecha", "Cliente"], [lunes, "x"]]), /^Error: vz: .*«Monto»/);
});

prueba("armar el mail: números, comentario de la IA y detalle; sin IA sale igual", () => {
  const datos = calcular(planilla);
  const nodos = { "Calcular la semana": items({ datos }) };
  const ia = { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Gran semana: el taladro se lució." }] } }] };
  const conIA = correr("armar-mail.js", { entrada: items(ia), nodos, previo: "Escribir el comentario con IA" })[0].json;
  assert.equal(conIA.asunto, "Tu semana: $ 200.000 en ventas");
  assert.match(conIA.texto, /Vendiste \$ 200\.000 en 4 ventas \(ticket promedio \$ 50\.000\)\. \+100% contra la semana anterior \(\$ 100\.000\)\./);
  assert.match(conIA.texto, /Lo que más se vendió:\n• Taladro: \$ 170\.000/);
  assert.match(conIA.texto, /Medios de pago: Mercado Pago 85% · /);
  assert.match(conIA.texto, /\n\nGran semana: el taladro se lució\.$/);
  assert.match(conIA.detalle, /enviado: \$ 200\.000 en 4 ventas \(\+100%\)\.$/);

  const sinIA = correr("armar-mail.js", { entrada: items({ error: { message: "503" } }), nodos, previo: "Escribir el comentario con IA" })[0].json;
  assert.doesNotMatch(sinIA.texto, /Gran semana/);
  assert.match(sinIA.detalle, /Sin el comentario de la IA/);

  const vacia = calcular([planilla[0]]);
  const sinVentas = correr("armar-mail.js", { entrada: items(ia), nodos: { "Calcular la semana": items({ datos: vacia }) }, previo: "Escribir el comentario con IA" })[0].json;
  assert.equal(sinVentas.asunto, "Tu semana: sin ventas cargadas");
});

terminar();
