// Prueba el código de los nodos Code con una planilla de reseñas simulada.
//   node n8n/fuentes/respuestas-resenas/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "R1",
  gid: "",
  umbralNegativa: 3,
  contacto: "WhatsApp 291 555-0000",
  infoNegocio: "Mueblería.",
  destinatarios: "yo@empresa.com",
  empresa: "Muebles Sur",
};
const HOJA = "'Reseñas'";
const PLANILLA = [
  ["Fecha", "Cliente", "Dónde", "Estrellas", "Reseña", "Respuesta sugerida"],
  ["2026-11-01", "Ana", "Google", 5, "Excelente atención, la mesa quedó hermosa.", ""],
  ["2026-11-02", "Juan", "Google", 2, "Tardaron tres semanas más de lo prometido.", ""],
  ["2026-11-03", "Rosa", "Google", 5, "Ya respondida", "¡Gracias Rosa!"],
  ["2026-11-04", "Leo", "Google", 4, "Lindo todo, pero me atendieron de mala manera.", ""],
  ["2026-11-05", "", "", "", "", ""],
];
const planear = (values = PLANILLA) =>
  correr("que-hacer.js", {
    nodos: { "Datos de la configuración": items(config), "Elegir la pestaña": items({ hoja: HOJA }), "Leer las reseñas": items({ values }) },
  })[0].json;

prueba("qué hacer: las reseñas sin respuesta, con un pedido a la IA que no promete ni inventa", () => {
  const plan = planear();
  assert.deepEqual(plan.pendientes.map((p) => [p.cliente, p.estrellas]), [["Ana", 5], ["Juan", 2], ["Leo", 4]]);
  const sistema = plan.pendientes[0].pedidoIA.system_instruction.parts[0].text;
  assert.match(sistema, /no admitas responsabilidades legales ni prometas devoluciones/);
  assert.match(sistema, /\(WhatsApp 291 555-0000\)/);
  assert.match(plan.pendientes[1].pedidoIA.contents[0].parts[0].text, /^Estrellas: 2 de 5\nReseña de Juan:/);
  // Agrega las columnas que faltan.
  assert.deepEqual(plan.nuevas.map((n) => n.values[0][0]), ["Estado", "Comentario"]);
  assert.throws(() => planear([["Fecha", "Cliente"], ["x", "y"]]), /^Error: vz: .*«Reseña»/);
});

const gemini = (json) => ({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(json) }] } }] });

prueba("juntar: respuestas a la planilla y aviso de las negativas (por estrellas o por la IA)", () => {
  const plan = planear();
  const j = correr("juntar.js", {
    nodos: {
      "Qué hacer": items(plan),
      "Pedidos a la IA": items(...plan.pendientes),
      "Pensar las respuestas con IA": items(
        gemini({ respuesta: "¡Gracias, Ana! Nos alegra mucho.", negativa: false, tema: "atención" }),
        gemini({ respuesta: "=Perdón por la demora, Juan.", negativa: false, tema: "demora en la entrega" }),
        { error: { message: "503" } },
      ),
    },
  })[0].json;
  const c = Object.fromEntries(j.cuerpo.data.map((d) => [d.range, d.values[0][0]]));
  assert.equal(c[`${HOJA}!F2`], "¡Gracias, Ana! Nos alegra mucho.");
  assert.equal(c[`${HOJA}!G2`], "Para responder");
  // Juan: 2 estrellas (menos del umbral) aunque la IA no la marcó: negativa. Sin fórmulas.
  assert.deepEqual([c[`${HOJA}!F3`], c[`${HOJA}!G3`], c[`${HOJA}!H3`]], ["'=Perdón por la demora, Juan.", "Negativa: responder", "demora en la entrega"]);
  assert.equal(c[`${HOJA}!F5`], undefined, "Leo: la IA falló, se reintenta");
  assert.equal(j.fallaron, 1);
  assert.equal(j.avisos.length, 1);
  assert.equal(j.avisos[0].asunto, "Reseña negativa en Google: Juan (2 ★)");
  assert.match(j.avisos[0].texto, /«Tardaron tres semanas más de lo prometido\.»\n\nTe dejamos una respuesta sugerida/);
  assert.match(j.avisos[0].clave, /^resena-negativa-[0-9a-f]{8}$/);

  const avisos = correr("avisos.js", {
    nodos: { Juntar: items(j), "Datos de la configuración": items(config), "Filtrar los ya avisados": items({ nuevas: [j.avisos[0].clave] }) },
  }).map((i) => i.json);
  assert.deepEqual(avisos.map((a) => a.para), ["yo@empresa.com"]);
  const detalle = correr("armar-detalle.js", {
    nodos: { Juntar: items(j), "Anotar en la planilla": items({}), Avisos: items(...avisos), "Mandar los avisos": items({ id: "1" }) },
  })[0].json;
  assert.equal(
    detalle.detalle,
    "Respuestas sugeridas para 2 reseñas (1 negativa): están en tu planilla para que las revises y las publiques. Te avisamos de la negativa por mail. La IA no pudo con 1 reseña: lo volvemos a intentar.",
  );
  assert.equal(detalle.claves, j.avisos[0].clave);
});

terminar();
