// Prueba el código de los nodos Code con una planilla de turnos simulada.
//   node n8n/fuentes/servicios-periodicos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  servicios: "Limpieza dental: 180\nControl = 30 días\nPalabras sin número",
  asunto: "¿Reservamos tu próximo turno de {servicio}?",
  texto: "Hola {cliente}: pasaron {dias} días desde tu último turno de {servicio} ({ultimo}). {empresa}",
  empresa: "Consultorio Sonrisa",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const encabezados = ["Fecha", "Hora", "Cliente", "Mail", "Teléfono", "Servicio", "Estado", "Comentario"];
const planear = (filas, cambios = {}, reservas = "https://app/reservar/t") =>
  correr("a-quienes-escribirles.js", {
    nodos: {
      "Datos de la configuración": items({ ...config, ...cambios }),
      "Leer los turnos": items({ values: [encabezados, ...filas] }),
      "Pedir los links": items({ ok: true, links: [], reservas }),
    },
  })[0].json;

const filas = [
  [dia(-182), "10:00", "Ana López", "ana@ejemplo.com", "", "Limpieza dental", "", ""], // le toca (hace 182, cada 180)
  [dia(-400), "10:00", "Ana López", "ana@ejemplo.com", "", "Limpieza dental", "", ""], // uno más viejo: cuenta el último
  [dia(-35), "11:00", "Juan Pérez", "juan@ejemplo.com", "", "Control", "", ""], // le toca (hace 35, cada 30)
  [dia(-31), "11:00", "Rosa", "rosa@ejemplo.com", "", "Control", "", ""],
  [dia(5), "11:00", "Rosa", "rosa@ejemplo.com", "", "Control", "", ""], // ya tiene el próximo
  [dia(-100), "12:00", "Vieja", "vieja@ejemplo.com", "", "Control", "", ""], // le tocó hace más de un mes: no
  [dia(-40), "12:00", "Cancelado", "c@ejemplo.com", "", "Control", "Cancelado", ""],
  [dia(-40), "12:00", "Sin Mail", "", "", "Control", "", ""],
  [dia(-40), "12:00", "Otro Servicio", "o@ejemplo.com", "", "Blanqueamiento", "", ""], // sin días para ese servicio
  [dia(-40), "", "Espera", "e@ejemplo.com", "", "Control", "Lista de espera", ""],
];

prueba("a quiénes escribirles: los que les toca volver, una vez por último turno", () => {
  const plan = planear(filas);
  assert.deepEqual(plan.candidatos.map((c) => [c.nombre, c.servicio]), [["Ana López", "Limpieza dental"], ["Juan Pérez", "Control"]]);
  assert.equal(plan.conProximo, 1);
  const ana = plan.candidatos[0];
  assert.equal(ana.clave, `periodico-ana_ejemplo_com-limpieza_dental-${dia(-182).replace(/-/g, "_")}`);
  assert.equal(ana.asunto, "¿Reservamos tu próximo turno de Limpieza dental?");
  assert.equal(
    ana.texto,
    `Hola Ana: pasaron 182 días desde tu último turno de Limpieza dental (${dia(-182).split("-").reverse().join("/")}). Consultorio Sonrisa\n\nElegí el día y la hora acá:\nhttps://app/reservar/t`,
  );
  // Sin página de reservas, sin link.
  assert.doesNotMatch(planear(filas, {}, "").candidatos[0].texto, /https/);
  // Un número solo vale para todos los servicios.
  assert.deepEqual(planear(filas, { servicios: "35" }).candidatos.map((c) => c.nombre), ["Juan Pérez", "Otro Servicio"]);
  assert.throws(() => planear(filas, { servicios: "nada" }), /^Error: vz: Falta decir cada cuántos días/);
});

prueba("armar el detalle", () => {
  const plan = planear(filas);
  const detalle = correr("armar-detalle.js", {
    nodos: {
      "A quiénes escribirles": items(plan),
      "Resultado de los envíos": items({ enviados: plan.candidatos, fallidos: [], claves: plan.ids }),
    },
  })[0].json;
  assert.equal(
    detalle.detalle,
    "Les escribimos para que reserven su próximo turno a 2 clientes: Ana López (Limpieza dental), Juan Pérez (Control). Con el link de tu página de reservas. 1 cliente ya tiene el próximo turno reservado.",
  );
  assert.equal(correr("armar-detalle.js", { nodos: { "A quiénes escribirles": items({ ...plan, candidatos: [] }) } })[0].json.detalle.startsWith("Hoy no le toca volver"), true);
});

terminar();
