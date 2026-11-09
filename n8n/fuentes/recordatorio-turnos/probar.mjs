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
/** Como en el workflow: la planilla, los turnos que se le pasan a la web y los links que devuelve. */
const planear = (values, { cambios = {}, links = (turnos) => turnos.map(() => "") } = {}) => {
  const nodos = { "Datos de la configuración": items({ ...config, ...cambios }), "Leer los turnos": items({ values }) };
  const { turnos } = correr("turnos-para-links.js", { entrada: items({ values }), nodos })[0].json;
  return correr("a-quienes-escribirles.js", {
    nodos: { ...nodos, "Turnos para los links": items({ turnos }), "Pedir los links": items({ ok: true, links: links(turnos), reservas: "" }) },
  })[0].json;
};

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

prueba("el link de cada turno (#62): la web lo firma y va en el recordatorio", () => {
  const conLinks = planear(planilla, { links: (turnos) => turnos.map((t) => `https://app/turno/${t.hora.replace(":", "")}`) });
  assert.equal(conLinks.conLinkDeTurno, 2);
  // Los turnos que se le pasan a la web: los de mañana, sin cancelados ni sin mail.
  const { turnos } = correr("turnos-para-links.js", { entrada: items({ values: planilla }), nodos: {} })[0].json;
  assert.deepEqual(turnos, [
    { fecha: manana, hora: "16:00", mail: "ana@ejemplo.com" },
    { fecha: manana, hora: "10:30", mail: "juan@ejemplo.com" },
  ]);
  // El texto de la empresa no tiene {link}: va al final.
  assert.match(conLinks.candidatos[1].texto, /Peluquería Rulos\n\nPara confirmar que venís, cambiar el horario o cancelarlo:\nhttps:\/\/app\/turno\/1600$/);
  // Con {link} en el texto, va ahí; sin página de reservas, ese renglón no va.
  const texto = "Hola {cliente}: mañana a las {hora}.\nConfirmá acá: {link}\n{empresa}";
  assert.equal(planear(planilla, { cambios: { texto }, links: (t) => t.map(() => "https://x/t") }).candidatos[0].texto, "Hola Juan: mañana a las 10:30.\nConfirmá acá: https://x/t\nPeluquería Rulos");
  assert.equal(planear(planilla, { cambios: { texto } }).candidatos[0].texto, "Hola Juan: mañana a las 10:30.\nPeluquería Rulos");
  // La lista de espera (sin hora, «Lista de espera») no es un turno.
  const conEspera = planear([...planilla, [serial(manana), "", "Rosa", "rosa@ejemplo.com", "Corte", "Lista de espera"]]);
  assert.equal(conEspera.turnos, 4);
  assert.equal(conEspera.candidatos.length, 2);
});

prueba("después del turno (#63): a los que vinieron ayer, con el link de la reseña", () => {
  const ayer = dia(-1);
  const conAyer = [
    ...planilla,
    [serial(ayer), "10:00", "Vino Bien", "vino@ejemplo.com", "Color", "Confirmado"],
    [serial(ayer), "11:00", "No Vino", "no@ejemplo.com", "Corte", "Ausente"],
    [serial(ayer), "12:00", "Canceló", "c2@ejemplo.com", "Corte", "Cancelado"],
  ];
  assert.equal(planear(conAyer).candidatos.length, 2, "sin la opción, no se escribe después");
  const plan = planear(conAyer, { cambios: { despues: "si", linkResena: "https://g.page/r/abc" } });
  const despues = plan.candidatos.filter((c) => c.tipo === "despues");
  assert.deepEqual(despues.map((c) => [c.nombre, c.clave]), [["Vino Bien", `despues-${ayer.replace(/-/g, "_")}-10_00-vino_ejemplo_com`]]);
  assert.equal(despues[0].asunto, "¿Cómo te fue, Vino?");
  assert.match(despues[0].texto, /^Hola Vino:\n\nGracias por venir ayer a Peluquería Rulos\. ¿Cómo te fue con Color\?/);
  assert.match(despues[0].texto, /nos dejes una reseña: https:\/\/g\.page\/r\/abc\n\n¡Te esperamos la próxima!\nPeluquería Rulos$/);
  // Sin link de reseña, ese renglón no va.
  const sinResena = planear(conAyer, { cambios: { despues: "si" } }).candidatos.find((c) => c.tipo === "despues");
  assert.doesNotMatch(sinResena.texto, /reseña|linkResena/);
  assert.match(sinResena.texto, /respondiendo este mail\.\n\n¡Te esperamos la próxima!/);
  // El detalle cuenta los dos.
  const detalle = correr("armar-detalle.js", {
    nodos: { "A quiénes escribirles": items(plan), "Resultado de los envíos": items({ enviados: plan.candidatos, fallidos: [], claves: plan.ids }) },
  })[0].json;
  assert.match(detalle.detalle, /^Recordamos 2 turnos de mañana .* Les escribimos a los que vinieron ayer: Vino Bien \(10:00\)\./);
});

terminar();
