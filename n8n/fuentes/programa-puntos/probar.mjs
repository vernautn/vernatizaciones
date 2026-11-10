// Prueba el código de los nodos Code con planillas de ventas y de puntos simuladas.
//   node n8n/fuentes/programa-puntos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  ventas: "V1",
  ventasGid: "",
  pesosPorPunto: 1000,
  desdeCuando: "",
  desde: 0,
  puntosPremio: 100,
  premio: "un 10% de descuento en tu próxima compra",
  asunto: "¡Ya tenés {puntos} puntos, {cliente}!",
  texto: "Hola {cliente}: juntaste {puntos} puntos en {empresa}. Te ganaste {premio}.",
  empresa: "Muebles Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};
const HOJA = "'Puntos'";
const VENTAS = [
  ["Fecha", "Cliente", "Detalle", "Monto", "Mail"],
  [dia(40), "Ana López", "Mesa", 90000, "ana@ej.com"],
  [dia(3), "Ana López", "Silla", 25500, "ANA@ej.com"], // 115.500 → 115 puntos
  [dia(5), "Juan Paz", "Lustre", 6500, "juan@ej.com"], // 6 puntos
  [dia(2), "Consumidor final", "Clavos", 2000, ""],
];
const calcular = (puntos, cambios = {}, ventas = VENTAS) => {
  const conf = { ...config, ...cambios };
  const pedidos = correr("planillas-a-leer.js", { entrada: items(conf) });
  const planillas = { ventas: grilla({ Ventas: ventas }), puntos: grilla({ Puntos: puntos }) };
  return correr("a-quienes-escribirles.js", {
    nodos: {
      "Datos de la configuración": items(conf),
      "Planillas a leer": pedidos,
      "Leer las planillas": items(...pedidos.map((p) => planillas[p.json.papel])),
    },
  })[0].json;
};
const celdas = (data) => Object.fromEntries(data.map((d) => [d.range, d.values[0][0]]));

prueba("planilla vacía: títulos, un cliente por mail y el aviso del premio", () => {
  const r = calcular([]);
  const c = celdas(r.cuerpo.data);
  assert.deepEqual([c[`${HOJA}!A1`], c[`${HOJA}!C1`], c[`${HOJA}!E1`]], ["Cliente", "Puntos ganados", "Saldo"]);
  assert.deepEqual([c[`${HOJA}!B2`], c[`${HOJA}!C2`], c[`${HOJA}!D2`], c[`${HOJA}!E2`], c[`${HOJA}!F2`]], ["ana@ej.com", 115, 0, 115, dia(3)]);
  assert.deepEqual([c[`${HOJA}!B3`], c[`${HOJA}!C3`]], ["juan@ej.com", 6]);
  assert.equal(r.nuevosClientes, 2);
  assert.deepEqual(r.candidatos.map((x) => [x.para, x.clave]), [["ana@ej.com", "puntos-ana_ej_com-1"]]);
  assert.equal(r.candidatos[0].asunto, "¡Ya tenés 115 puntos, Ana!");
  assert.equal(r.candidatos[0].texto, "Hola Ana: juntaste 115 puntos en Muebles Sur. Te ganaste un 10% de descuento en tu próxima compra.");
});

prueba("planilla con datos: respeta los canjeados, recalcula el saldo y no avisa sin saldo", () => {
  const puntos = [
    ["Cliente", "Mail", "Puntos ganados", "Canjeados", "Saldo", "Última compra", "Notas"],
    ["Ana (la de siempre)", "ana@ej.com", 90, 100, -10, dia(40), "Le gusta el roble"],
    ["Juan Paz", "juan@ej.com", 6, 0, 6, dia(5), ""],
  ];
  const r = calcular(puntos);
  // Ana canjeó 100: le quedan 15 (no le alcanza para otro premio: sin aviso). Juan ya estaba al día.
  assert.deepEqual(celdas(r.cuerpo.data), { [`${HOJA}!C2`]: 115, [`${HOJA}!E2`]: 15, [`${HOJA}!F2`]: dia(3) });
  assert.deepEqual([r.actualizados, r.nuevosClientes, r.candidatos.length], [1, 0, 0]);
});

prueba("solo las compras desde la activación, y sin columna «Mail» un error claro", () => {
  const desde = Math.floor(Date.parse(`${dia(10)}T12:00:00-03:00`) / 1000);
  const r = calcular([], { desdeCuando: "activacion", desde });
  const c = celdas(r.cuerpo.data);
  assert.equal(c[`${HOJA}!C2`], 25, "solo la silla de hace 3 días");
  assert.equal(r.candidatos.length, 0);
  assert.throws(() => calcular([], {}, [["Fecha", "Cliente", "Monto"], [dia(1), "Ana", 100]]), /^Error: vz: .*«Mail»/);
});

prueba("armar el detalle", () => {
  const plan = calcular([]);
  const detalle = correr("armar-detalle.js", {
    nodos: {
      "A quiénes escribirles": items(plan),
      "Anotar los puntos": items({}),
      "Resultado de los envíos": items({ enviados: plan.candidatos, fallidos: [], claves: plan.ids }),
    },
  })[0].json;
  assert.equal(detalle.detalle, "Puntos al día: 2 clientes nuevos. Les avisamos que llegaron al premio a Ana López (115 puntos).");
});

terminar();
