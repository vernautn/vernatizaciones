// Prueba el código de los nodos Code con una planilla de ventas simulada.
//   node n8n/fuentes/clientes-inactivos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  dias: 60,
  destinatarios: "yo@empresa.com",
  asunto: "¡Te extrañamos, {cliente}!",
  texto: "Hola {cliente}: hace rato que no pasás por {empresa}. ¿Te ayudamos con algo?",
  empresa: "Ferretería Norte",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const planear = (values, cambios = {}) =>
  correr("a-quienes-escribirles.js", {
    entrada: items({ values }),
    nodos: { "Datos de la configuración": items({ ...config, ...cambios }) },
  })[0].json;

const planilla = [
  ["Fecha", "Cliente", "Detalle", "Monto", "Mail"],
  [dia(-120), "Ana López", "Taladro", 85000, "ana@ejemplo.com"],
  [dia(-62), "Ana López", "Mechas", 15000, "ANA@ejemplo.com"], // última compra hace 62 días: pasó el límite esta semana
  [dia(-63), "Juan Pérez", "Pintura", 40000, ""], // sin mail: va en la lista, no se le escribe
  [dia(-90), "Viejo Inactivo", "Cinta", 1000, "viejo@ejemplo.com"], // inactivo de antes: no se repite
  [dia(-10), "Activa", "Tornillos", 3000, "activa@ejemplo.com"],
  [dia(-61), "Consumidor final", "Cinta", 900, ""], // anónimo: no cuenta
  [dia(-400), "Hace Años", "Clavos", 500, "anios@ejemplo.com"], // más de un año: no cuenta
];

prueba("a quiénes escribirles: los que pasaron el límite esta semana, con la lista para vos", () => {
  const plan = planear(planilla);
  assert.equal(plan.clientes, 5);
  assert.equal(plan.inactivos, 3);
  assert.deepEqual(plan.nuevos, ["Ana López", "Juan Pérez"]);
  assert.equal(plan.aviso.asunto, "2 clientes dejaron de comprar");
  assert.match(plan.aviso.texto, /^Estos clientes pasaron esta semana los 60 días sin comprarte:\n\n• Ana López — última compra el \d{2}\/\d{2}\/\d{4} \(hace 62 días\)\. Te compró \$ 100\.000 en 2 compras\. ana@ejemplo\.com\n• Juan Pérez/);
  assert.match(plan.aviso.texto, /En total, 3 clientes no te compran hace más de 60 días\.\nA los que tienen mail les mandamos tu mensaje\.$/);
  assert.deepEqual(plan.candidatos.map((c) => [c.para, c.asunto]), [["ana@ejemplo.com", "¡Te extrañamos, Ana!"]]);
  assert.equal(plan.candidatos[0].clave, `inactivo-ana_ejemplo_com-${dia(-62).replace(/-/g, "_")}`);
});

prueba("a quiénes escribirles: sin mensaje para los clientes, solo la lista", () => {
  const plan = planear(planilla, { texto: "" });
  assert.deepEqual(plan.candidatos, []);
  assert.match(plan.aviso.texto, /Escribiles para saber cómo están/);
});

prueba("según la frecuencia de cada cliente: avisa antes a los que compran seguido", () => {
  const frecuente = [
    ["Fecha", "Cliente", "Detalle", "Monto", "Mail"],
    // Compra cada ~10 días y hace 22 que no viene: con días fijos (60) no aparecería.
    [dia(-52), "Rosa", "Café", 1000, "rosa@ejemplo.com"],
    [dia(-42), "Rosa", "Café", 1000, "rosa@ejemplo.com"],
    [dia(-32), "Rosa", "Café", 1000, "rosa@ejemplo.com"],
    [dia(-22), "Rosa", "Café", 1000, "rosa@ejemplo.com"],
    // Compra cada ~10 días y vino hace 5: está bien.
    [dia(-25), "Tomás", "Té", 1000, "tomas@ejemplo.com"],
    [dia(-15), "Tomás", "Té", 1000, "tomas@ejemplo.com"],
    [dia(-5), "Tomás", "Té", 1000, "tomas@ejemplo.com"],
    // Una sola compra: se usan los días fijos.
    [dia(-62), "Ana López", "Mechas", 15000, "ana@ejemplo.com"],
  ];
  const plan = planear(frecuente, { criterio: "frecuencia" });
  assert.deepEqual(plan.nuevos, ["Ana López", "Rosa"]);
  assert.match(plan.aviso.texto, /^Estos clientes tardan más del doble de lo que suelen en volver a comprarte \(o pasaron los 60 días, si te compraron menos de 3 veces\):/);
  assert.match(plan.aviso.texto, /• Rosa — última compra el .* \(hace 22 días\)\. Te compró \$ 4\.000 en 4 compras\. Suele comprar cada 10 días\. rosa@ejemplo\.com/);
  assert.doesNotMatch(plan.aviso.texto, /Tomás/);
  assert.match(plan.aviso.texto, /En total, 2 clientes están en esa situación\./);
  // Con días fijos, Rosa no aparece.
  assert.deepEqual(planear(frecuente).nuevos, ["Ana López"]);
});

prueba("armar el detalle", () => {
  const plan = planear(planilla);
  const detalle = (nodosExtra) =>
    correr("armar-detalle.js", { nodos: { "A quiénes escribirles": items(plan), ...nodosExtra } })[0].json.detalle;
  assert.equal(
    detalle({ Avisarte: items({}), "Resultado de los envíos": items({ enviados: plan.candidatos, fallidos: [], claves: plan.ids }) }),
    "Dejaron de comprar (más de 60 días): Ana López, Juan Pérez. Te mandamos la lista. Les escribimos a Ana López.",
  );
  const nadie = correr("armar-detalle.js", {
    nodos: { "A quiénes escribirles": items({ ...plan, nuevos: [] }) },
  })[0].json.detalle;
  assert.equal(nadie, "Revisamos 5 clientes: esta semana ninguno pasó los 60 días sin comprar.");
  // Con el criterio por frecuencia, el detalle no habla de los días fijos (pasó en la prueba con Google).
  const conFrecuencia = correr("armar-detalle.js", {
    nodos: { "A quiénes escribirles": items({ ...plan, porFrecuencia: true }), Avisarte: items({}) },
  })[0].json.detalle;
  assert.equal(conFrecuencia, "Dejaron de comprar (tardan más del doble de lo que suelen): Ana López, Juan Pérez. Te mandamos la lista.");
});

terminar();
