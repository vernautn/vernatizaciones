// Prueba el código de los nodos Code con una planilla de ventas simulada.
//   node n8n/fuentes/recompra/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  ciclos: "Alimento balanceado: 30\nShampoo = 45 días",
  diasAntes: 2,
  asunto: "¿Ya se te está terminando el {producto}?",
  texto: "Hola {cliente}:\n\nTe escribimos porque ya debe estar por terminarse tu {producto}. Si querés, te lo preparamos.\n\n{empresa}",
  empresa: "Pet Shop Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const planear = (filas, cambios = {}) =>
  correr("que-recordar.js", { entrada: items({ values: filas }), nodos: { "Datos de la configuración": items({ ...config, ...cambios }) } })[0].json;

const planilla = [
  ["Fecha", "Cliente", "Producto", "Monto", "Mail"],
  // Ciclo fijo de 30 días: le toca en 1 día (con 2 días de anticipación, ya se le recuerda).
  [dia(-29), "Ana López", "2 Alimento balanceado 15 kg", 30000, "ana@ejemplo.com"],
  // Ciclo propio: compra pipetas cada 20 días y la última fue hace 20.
  [dia(-60), "Ana López", "Pipeta", 5000, "ana@ejemplo.com"],
  [dia(-40), "Ana López", "Pipeta", 5000, "ana@ejemplo.com"],
  [dia(-20), "Ana López", "Pipeta", 5000, "ana@ejemplo.com"],
  // Correa: una sola compra y nadie la recompra: sin ciclo, no se recuerda.
  [dia(-300), "Ana López", "Correa", 8000, "ana@ejemplo.com"],
  // Juan compró arena una vez; los demás la recompran cada 15 y 16 días (mediana 15,5 → 16): le toca mañana.
  [dia(-15), "Juan", "Arena sanitaria", 3000, "juan@ejemplo.com"],
  [dia(-46), "Rosa", "Arena sanitaria", 3000, "rosa@ejemplo.com"],
  [dia(-31), "Rosa", "Arena sanitaria", 3000, "rosa@ejemplo.com"], // a Rosa le tocaba hace 16 días: ya dejó de comprar
  [dia(-80), "Tomás", "Arena sanitaria", 3000, "tomas@ejemplo.com"],
  [dia(-64), "Tomás", "Arena sanitaria", 3000, "tomas@ejemplo.com"], // Tomás: le tocaba hace mucho
  // Sin mail: no se le puede escribir.
  [dia(-29), "Mostrador", "Alimento balanceado", 30000, ""],
];

prueba("ayuda de ventas: el producto sin la cantidad adelante", () => {
  const plan = planear([["Fecha", "Cliente", "Detalle", "Mail"], [dia(-29), "Ana", "x2 Alimento balanceado", "ana@ejemplo.com"]]);
  assert.equal(plan.recordatorios[0].producto, "Alimento balanceado");
});

prueba("qué recordar: ciclo fijo, propio o el de los demás clientes", () => {
  const plan = planear(planilla);
  const resumen = plan.recordatorios.map((r) => [r.mail, r.producto, r.ciclo]);
  assert.deepEqual(resumen, [
    ["ana@ejemplo.com", "Alimento balanceado 15 kg", 30],
    ["ana@ejemplo.com", "Pipeta", 20],
    ["juan@ejemplo.com", "Arena sanitaria", 16],
  ]);
  assert.equal(plan.recordatorios[0].clave, `recompra-ana_ejemplo_com-alimento_balanceado_15_kg-${dia(-29).replace(/-/g, "_")}`);
  assert.equal(plan.clientes, 4); // «Mostrador» sin mail no cuenta
});

prueba("qué recordar: sin anticipación, el del ciclo fijo todavía no", () => {
  const plan = planear(planilla, { diasAntes: 0 });
  assert.ok(!plan.recordatorios.some((r) => r.producto.startsWith("Alimento")));
});

prueba("un mail por cliente, con todos sus productos y las claves", () => {
  const plan = planear(planilla);
  const mails = correr("un-mail-por-cliente.js", {
    nodos: {
      "Qué recordar": items(plan),
      "Datos de la configuración": items(config),
      "Filtrar los ya recordados": items({ nuevas: plan.recordatorios.map((r) => r.clave) }),
    },
  }).map((i) => i.json);
  assert.equal(mails.length, 2);
  assert.equal(mails[0].para, "ana@ejemplo.com");
  assert.equal(mails[0].asunto, "¿Ya se te está terminando el Alimento balanceado 15 kg y Pipeta?");
  assert.match(mails[0].texto, /^Hola Ana:\n\nTe escribimos porque ya debe estar por terminarse tu Alimento balanceado 15 kg y Pipeta\./);
  assert.equal(mails[0].claves.length, 2);
  // Lo ya recordado no se repite.
  const soloJuan = correr("un-mail-por-cliente.js", {
    nodos: {
      "Qué recordar": items(plan),
      "Datos de la configuración": items(config),
      "Filtrar los ya recordados": items({ nuevas: [plan.recordatorios[2].clave] }),
    },
  });
  assert.deepEqual(soloJuan.map((i) => i.json.para), ["juan@ejemplo.com"]);
  // Con las bajas: Ana se dio de baja; a Juan le llega con el link.
  const conBajas = correr("un-mail-por-cliente.js", {
    nodos: {
      "Qué recordar": items(plan),
      "Datos de la configuración": items(config),
      "Filtrar los ya recordados": items({ nuevas: plan.recordatorios.map((r) => r.clave) }),
      "Pedir las bajas": items({ ok: true, bajas: ["ana@ejemplo.com"], links: { "juan@ejemplo.com": "https://app/baja/j" } }),
    },
  }).map((i) => i.json);
  assert.deepEqual(conBajas.map((m) => m.para), ["juan@ejemplo.com"]);
  assert.match(conBajas[0].texto, /darte de baja acá:\nhttps:\/\/app\/baja\/j$/);
});

prueba("resultado y detalle: claves solo de lo que salió", () => {
  const mails = items(
    { para: "ana@ejemplo.com", nombre: "Ana López", claves: ["k1", "k2"], productos: ["Alimento", "Pipeta"] },
    { para: "juan@ejemplo.com", nombre: "Juan", claves: ["k3"], productos: ["Arena"] },
  );
  const r = correr("resultado-envios.js", { entrada: items({ id: "m1" }, { error: { message: "403" } }), nodos: { "Un mail por cliente": mails } })[0].json;
  assert.equal(r.claves, "k1,k2");
  const d = correr("armar-detalle.js", { nodos: { "Qué recordar": items({ recordatorios: [1, 2], clientes: 3 }), "Resultado de los envíos": items(r) } })[0].json;
  assert.equal(d.resultado, "error");
  assert.equal(d.detalle, "Les recordamos volver a comprar a Ana López (Alimento, Pipeta). No pudimos escribirle a Juan: lo volvemos a intentar mañana.");
  assert.equal(d.claves, "k1,k2");
  const nada = correr("armar-detalle.js", { nodos: { "Qué recordar": items({ recordatorios: [], clientes: 3 }) } })[0].json;
  assert.equal(nada.detalle, "Revisamos las compras de 3 clientes: hoy a nadie le toca volver a comprar.");
});

terminar();
