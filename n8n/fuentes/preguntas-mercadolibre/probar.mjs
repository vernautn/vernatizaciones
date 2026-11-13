// Prueba el código de los nodos Code con preguntas y respuestas simuladas.
//   node n8n/fuentes/preguntas-mercadolibre/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const ACTIVADA = Date.parse("2026-11-10T12:00:00Z") / 1000;
const config = {
  desde: ACTIVADA, cuenta: "123", modo: "responder", empresa: "Muebles Sur",
  infoNegocio: "Hacemos envíos a todo el país. Las sillas son de roble macizo.", emailAviso: "yo@empresa.com",
};
const pregunta = (id, texto, fecha = "2026-11-12T10:00:00.000-03:00", status = "UNANSWERED") =>
  ({ id, item_id: `MLA${id}`, text: texto, status, date_created: fecha, from: { id: 99 } });
const gemini = (obj) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: "STOP" }] });
const publicacion = (id) => ({
  id: `MLA${id}`, title: "Silla de roble", price: 85000, currency_id: "ARS", available_quantity: 4, condition: "new",
  permalink: `https://articulo.mercadolibre.com.ar/MLA-${id}`, shipping: { free_shipping: true },
  attributes: [{ name: "Material", value_name: "Roble" }],
});

prueba("preguntas nuevas: solo las sin responder, desde la activación, de la más vieja a la más nueva", () => {
  const [r] = correr("preguntas-nuevas.js", {
    entrada: items({
      questions: [
        pregunta(3, "¿Hacen factura A?", "2026-11-12T11:00:00.000-03:00"),
        pregunta(2, "¿Es de roble?"),
        pregunta(1, "Vieja", "2026-11-01T10:00:00.000-03:00"),
        pregunta(4, "Ya respondida", "2026-11-12T10:00:00.000-03:00", "ANSWERED"),
        pregunta(5, "   "),
      ],
    }),
    nodos: { "Datos de la configuración": items(config) },
  });
  assert.deepEqual(r.json.preguntas.map((p) => p.id), ["2", "3"]);
  assert.equal(r.json.claves, "mlp-2,mlp-3");
  assert.equal(correr("preguntas-nuevas.js", { entrada: items({ questions: [] }), nodos: { "Datos de la configuración": items(config) } }).length, 0);

  const nuevas = correr("hay-nuevas.js", { entrada: items({ nuevas: ["mlp-3"] }), nodos: { "Preguntas nuevas": [r] } });
  assert.deepEqual(nuevas.map((i) => i.json.id), ["3"]);
});

prueba("el pedido lleva la publicación, la información del negocio y las reglas de Mercado Libre", () => {
  const [r] = correr("armar-pedido.js", {
    porItem: true,
    entrada: items(publicacion(2)),
    nodos: { "Datos de la configuración": items(config), "Preguntas para responder": items({ id: "2", texto: "¿Es de roble?" }) },
  });
  const sistema = r.json.pedido.system_instruction.parts[0].text;
  assert.match(sistema, /publicaciones de Mercado Libre de «Muebles Sur»/);
  assert.match(sistema, /Título: Silla de roble\nPrecio: \$ 85\.000\nUnidades disponibles: 4\nCondición: nuevo\nEnvío gratis: sí\nMaterial: Roble/);
  assert.match(sistema, /Prohibido por Mercado Libre: teléfonos, mails, WhatsApp/);
  assert.match(sistema, /Las sillas son de roble macizo/);
  assert.equal(r.json.pedido.contents[0].parts[0].text, "¿Es de roble?");
  // Sin la publicación (falló el pedido), lo dice.
  const [sin] = correr("armar-pedido.js", {
    porItem: true,
    entrada: items({ error: { message: "404" } }),
    nodos: { "Datos de la configuración": items(config), "Preguntas para responder": items({ id: "2", texto: "?" }) },
  });
  assert.match(sin.json.pedido.system_instruction.parts[0].text, /\(no pudimos leer la publicación\)/);
});

const preguntas = [
  { id: "2", publicacion: "MLA2", texto: "¿Es de roble?" },
  { id: "3", publicacion: "MLA3", texto: "¿Me pasás tu WhatsApp?" },
  { id: "4", publicacion: "MLA4", texto: "¿Hacen precio por cantidad?" },
  { id: "5", publicacion: "MLA5", texto: "¿Tiene garantía?" },
];
const leer = (cambios = {}) =>
  correr("leer-respuestas.js", {
    entrada: items(
      gemini({ respuesta: "¡Hola! Sí, es de roble macizo. ¡Saludos!", derivar: false }),
      gemini({ respuesta: "Escribinos al 11 5555 1234", derivar: false }),
      gemini({ respuesta: "", derivar: true, motivo: "Precio especial" }),
      { error: { message: "503 high demand" } },
    ),
    nodos: {
      "Datos de la configuración": items({ ...config, ...cambios }),
      "Preguntas para responder": items(...preguntas),
      "Ver la publicación": items(publicacion(2), publicacion(3), { error: {} }, publicacion(5)),
    },
  }).map((i) => i.json);

prueba("leer las respuestas: solo sale sola la segura y sin datos de contacto", () => {
  const [ok, contacto, deriva, falla] = leer();
  assert.equal(ok.responder, true);
  assert.equal(ok.respuesta, "¡Hola! Sí, es de roble macizo. ¡Saludos!");
  assert.equal(ok.titulo, "Silla de roble");
  assert.equal(contacto.responder, false);
  assert.equal(contacto.respuesta, "");
  assert.match(contacto.motivo, /datos de contacto o links/);
  assert.equal(deriva.responder, false);
  assert.equal(deriva.motivo, "Precio especial");
  assert.equal(deriva.titulo, "MLA4");
  assert.equal(falla.responder, false);
  assert.equal(falla.motivo, "La IA no pudo pensar una respuesta.");
  // Con «revisar antes», ninguna sale sola, pero queda el borrador.
  const revisar = leer({ modo: "revisar" });
  assert.equal(revisar.some((p) => p.responder), false);
  assert.equal(revisar[0].borrador, "¡Hola! Sí, es de roble macizo. ¡Saludos!");
});

prueba("el aviso: respondidas, pendientes y las que fallaron al mandarse", () => {
  const leidas = leer();
  const aviso = (resultados, cambios = {}) =>
    correr("armar-aviso.js", {
      nodos: {
        "Datos de la configuración": items({ ...config, ...cambios }),
        "Leer las respuestas": items(...leidas),
        ...(resultados ? { "Responder en Mercado Libre": items(...resultados) } : {}),
      },
    })[0].json;

  const bien = aviso([{ id: 2, answer: { text: "…" } }]);
  assert.equal(bien.resultado, "ok");
  assert.equal(bien.detalle, "Respondimos 1 pregunta en Mercado Libre. 3 preguntas esperan que las respondas vos (te las mandamos por mail).");
  assert.equal(bien.claves, "mlp-2,mlp-3,mlp-4,mlp-5");
  assert.equal(bien.avisar, true);
  assert.equal(bien.asunto, "3 preguntas de Mercado Libre esperan tu respuesta");
  assert.match(bien.texto, /• Silla de roble\n  Pregunta: ¿Me pasás tu WhatsApp\?\n  Respuesta sugerida: Escribinos al 11 5555 1234\n  La respuesta tenía datos de contacto/);
  assert.match(bien.texto, /Además respondimos 1 pregunta sola: las ves en el Historial\./);

  const fallo = aviso([{ error: { message: "403" } }]);
  assert.equal(fallo.resultado, "error");
  assert.match(fallo.texto, /No pudimos mandar la respuesta a Mercado Libre\./);

  const soloUna = correr("armar-aviso.js", {
    nodos: {
      "Datos de la configuración": items(config),
      "Leer las respuestas": items(leidas[0]),
      "Responder en Mercado Libre": items({ id: 2 }),
    },
  })[0].json;
  assert.equal(soloUna.avisar, false);
  assert.equal(soloUna.detalle, "Respondimos 1 pregunta en Mercado Libre. Preguntaron «¿Es de roble?».");

  const revisar = aviso(null, { modo: "revisar" });
  assert.match(revisar.texto, /Elegiste revisar las respuestas antes de que salgan\./);
});

terminar();
