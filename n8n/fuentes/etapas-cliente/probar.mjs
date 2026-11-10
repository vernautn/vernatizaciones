// Prueba el código de los nodos Code con una planilla de ventas simulada.
//   node n8n/fuentes/etapas-cliente/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "V1",
  gid: "",
  diasBienvenida: 2,
  asuntoPrimera: "¡Gracias por tu primera compra, {cliente}!",
  textoPrimera: "Hola {cliente}: gracias por elegir {empresa}.",
  comprasFrecuente: 3,
  asuntoFrecuente: "Ya sos de la casa, {cliente}",
  textoFrecuente: "Hola {cliente}: ya son {compras} compras. ¡Gracias!",
  montoVip: 100000,
  asuntoVip: "Un regalo para vos",
  textoVip: "Hola {cliente}: llevás {total} en compras.",
  empresa: "Muebles Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};
const planear = (filas, cambios = {}) =>
  correr("a-quienes-escribirles.js", {
    nodos: {
      "Datos de la configuración": items({ ...config, ...cambios }),
      "Leer las ventas": items({ values: [["Fecha", "Cliente", "Detalle", "Monto", "Mail"], ...filas] }),
    },
  })[0].json;

const VENTAS = [
  [dia(2), "Ana López", "Silla", 20000, "ana@ej.com"], // primera compra hace 2 días
  [dia(30), "Juan Paz", "Mesa", 10000, "juan@ej.com"],
  [dia(20), "Juan Paz", "Lustre", 5000, "juan@ej.com"],
  [dia(3), "Juan Paz", "Silla", 5000, "juan@ej.com"], // tercera compra: frecuente
  [dia(3), "Juan Paz", "Otra línea del mismo día", 1000, "juan@ej.com"], // mismo día: no es otra compra
  [dia(60), "Rosa", "Mesa", 60000, "rosa@ej.com"],
  [dia(1), "Rosa", "Aparador", 50000, "rosa@ej.com"], // pasó los $ 100.000 ayer: VIP (y no frecuente: 2 compras)
  [dia(15), "Leo", "Silla", 20000, "leo@ej.com"], // primera compra hace 15 días: ya pasó la ventana
  [dia(1), "Sin mail", "Silla", 20000, ""],
];

prueba("a quiénes escribirles: primera compra, frecuente y VIP, una vez cada uno", () => {
  const plan = planear(VENTAS);
  assert.equal(plan.clientes, 4);
  assert.deepEqual(
    plan.candidatos.map((c) => [c.nombre, c.etapa, c.clave]),
    [
      ["Ana López", "primera compra", "etapa-primera-ana_ej_com"],
      ["Juan Paz", "cliente frecuente", "etapa-frecuente-juan_ej_com"],
      ["Rosa", "cliente VIP", "etapa-vip-rosa_ej_com"],
    ],
  );
  assert.equal(plan.candidatos[0].asunto, "¡Gracias por tu primera compra, Ana!");
  assert.equal(plan.candidatos[1].texto, "Hola Juan: ya son 3 compras. ¡Gracias!");
  assert.equal(plan.candidatos[2].texto, "Hola Rosa: llevás $ 110.000 en compras.");
});

prueba("etapas sin texto no se mandan; si le tocan dos, la más alta", () => {
  const sinPrimera = planear(VENTAS, { textoPrimera: "" });
  assert.ok(!sinPrimera.candidatos.some((c) => c.etapa === "primera compra"));
  // Con 2 compras para ser frecuente, Rosa también lo es: le llega VIP (la más alta).
  const dos = planear(VENTAS, { comprasFrecuente: 2 });
  assert.deepEqual(dos.candidatos.filter((c) => c.nombre === "Rosa").map((c) => c.etapa), ["cliente VIP"]);
  // Sin monto VIP (0), no hay VIP.
  assert.ok(!planear(VENTAS, { montoVip: 0 }).candidatos.some((c) => c.etapa === "cliente VIP"));
  // Sin columna «Mail», un error claro.
  assert.throws(
    () =>
      correr("a-quienes-escribirles.js", {
        nodos: { "Datos de la configuración": items(config), "Leer las ventas": items({ values: [["Fecha", "Cliente", "Monto"], [dia(1), "Ana", 1]] }) },
      }),
    /^Error: vz: .*necesita una columna «Mail»/,
  );
});

prueba("armar el detalle", () => {
  const plan = planear(VENTAS);
  const detalle = (r) =>
    correr("armar-detalle.js", { nodos: { "A quiénes escribirles": items(plan), ...(r ? { "Resultado de los envíos": items(r) } : {}) } })[0].json;
  assert.equal(
    detalle({ enviados: plan.candidatos, fallidos: [], claves: plan.ids }).detalle,
    "Les escribimos a Ana López (primera compra), Juan Paz (cliente frecuente), Rosa (cliente VIP).",
  );
  assert.equal(detalle(null).detalle, "A los clientes que cambiaron de etapa ya les habíamos escrito.");
});

terminar();
