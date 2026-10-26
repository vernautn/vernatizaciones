// Prueba el código de los nodos Code con una planilla de turnos simulada.
//   node n8n/fuentes/recordatorio-turnos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  asunto: "Tu turno de mañana",
  texto: "Hola {cliente}: te esperamos mañana, {fecha}, a las {hora} ({servicio}). {empresa}",
  empresa: "Peluquería Rulos",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const serial = (iso) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000;
const manana = dia(1);
const planear = (values) =>
  correr("a-quienes-escribirles.js", { entrada: items({ values }), nodos: { "Datos de la configuración": items(config) } })[0].json;

const planilla = [
  ["Fecha", "Hora", "Cliente", "Mail", "Servicio", "Estado"],
  [serial(manana), 16 / 24, "Ana López", "ana@ejemplo.com", "Corte", "Confirmado"],
  [manana.split("-").reverse().join("/"), "10:30", "Juan Pérez", "juan@ejemplo.com", "Color", ""],
  [serial(manana), 0.5, "Cancela", "c@ejemplo.com", "Corte", "Cancelado"],
  [serial(manana), "11 hs", "Sin Mail", "", "Corte", ""],
  [serial(dia(2)), "09:00", "Pasado", "p@ejemplo.com", "Corte", ""],
];

prueba("a quiénes escribirles: los turnos de mañana, ordenados por hora, sin los cancelados", () => {
  const plan = planear(planilla);
  assert.equal(plan.manana, manana);
  assert.equal(plan.turnos, 4);
  assert.equal(plan.cancelados, 1);
  assert.deepEqual(plan.sinMail, ["Sin Mail"]);
  assert.deepEqual(plan.candidatos.map((c) => [c.nombre, c.hora]), [["Juan Pérez", "10:30"], ["Ana López", "16:00"]]);
  assert.match(plan.candidatos[1].texto, /^Hola Ana: te esperamos mañana, \S+ \d{2}\/\d{2}, a las 16:00 \(Corte\)\. Peluquería Rulos$/);
  assert.equal(plan.candidatos[1].clave, `turno-${manana.replace(/-/g, "_")}-16_00-ana_ejemplo_com`);
});

prueba("a quiénes escribirles: la hora junto con la fecha; sin columna Fecha avisa", () => {
  const plan = planear([["Fecha", "Cliente", "Mail"], [serial(manana) + 9.5 / 24, "Ana", "ana@ejemplo.com"]]);
  assert.equal(plan.candidatos[0].hora, "09:30");
  assert.throws(() => planear([["Cliente", "Mail"], ["A", "a@b.com"]]), /^Error: vz: .*«Fecha»/);
});

prueba("armar el detalle", () => {
  const plan = planear(planilla);
  const r = { enviados: plan.candidatos, fallidos: [], claves: plan.ids };
  const detalle = correr("armar-detalle.js", {
    nodos: { "A quiénes escribirles": items(plan), "Resultado de los envíos": items(r) },
  })[0].json;
  const fecha = manana.split("-").reverse().join("/");
  assert.equal(
    detalle.detalle,
    `Recordamos 2 turnos de mañana (${fecha}): Juan Pérez (10:30), Ana López (16:00). Sin mail en la planilla: Sin Mail. 1 turno cancelado: no se recuerdan.`,
  );
});

terminar();
