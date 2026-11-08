// Prueba el código de los nodos Code con informes simulados de /api/n8n/salud.
//   node n8n/fuentes/aviso-problemas/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const aviso = (informe) => correr("armar-aviso.js", { entrada: items(informe) })[0].json;
const detalle = (a) => correr("armar-detalle.js", { nodos: { "Armar el aviso": items(a) } })[0].json;
const base = { empresa: "Ferretería Norte", revisadas: 5, fallas: [], revisar: [], masFallas: 0, panel: "https://app.ejemplo/inicio" };

prueba("todo en orden: no sale ningún mail", () => {
  const a = aviso(base);
  assert.equal(a.cantidad, 0);
  assert.deepEqual(detalle(a), { resultado: "ok", detalle: "Revisamos 5 automatizaciones: todo en orden." });
});

prueba("fallas y cosas para revisar, con el link al panel", () => {
  const a = aviso({
    ...base,
    fallas: [{ automatizacion: "Resumen diario del negocio", cuando: "07/11/2026 20:00", texto: "No pudimos abrir tus planillas." }],
    masFallas: 2,
    revisar: [{ automatizacion: "Pago de Mercado Pago → venta registrada", texto: "Está atrasada. Corrió por última vez hace 2 horas." }],
  });
  assert.equal(a.cantidad, 4);
  assert.equal(a.asunto, "4 cosas para revisar en tus automatizaciones");
  assert.match(a.texto, /^Hola:\n\nEsto es lo que encontramos al revisar las automatizaciones de Ferretería Norte\./);
  assert.match(
    a.texto,
    /Fallas de las últimas 24 horas:\n• Resumen diario del negocio \(07\/11\/2026 20:00\): No pudimos abrir tus planillas\.\n• Y 2 fallas más: las ves en el Historial\./,
  );
  assert.match(a.texto, /Para revisar:\n• Pago de Mercado Pago → venta registrada: Está atrasada\./);
  assert.match(a.texto, /En tu panel está el detalle y qué hacer: https:\/\/app\.ejemplo\/inicio$/);
  assert.equal(
    detalle(a).detalle,
    "Revisamos 5 automatizaciones: 3 fallas en las últimas 24 horas y 1 cosa para revisar. Aviso enviado.",
  );
});

prueba("una sola cosa, en singular", () => {
  const a = aviso({ ...base, revisadas: 1, revisar: [{ automatizacion: "Alerta de stock bajo", texto: "Necesita tu cuenta de Google." }] });
  assert.equal(a.asunto, "1 cosa para revisar en tus automatizaciones");
  assert.doesNotMatch(a.texto, /Fallas/);
  assert.equal(detalle(a).detalle, "Revisamos 1 automatización: 1 cosa para revisar. Aviso enviado.");
});

prueba("sin otras automatizaciones funcionando", () => {
  assert.match(detalle(aviso({ ...base, revisadas: 0 })).detalle, /^No tenés otras automatizaciones funcionando/);
});

terminar();
