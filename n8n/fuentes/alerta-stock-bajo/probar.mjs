// Prueba el código de los nodos Code con una planilla de stock simulada.
//   node n8n/fuentes/alerta-stock-bajo/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = { planilla: "P1", gid: "", destinatarios: "yo@empresa.com,compras@empresa.com", empresa: "Ferretería Norte" };

prueba("elegir la pestaña: la del link, la que se llama Stock o la primera", () => {
  const hojas = { sheets: [{ properties: { sheetId: 0, title: "Ventas" } }, { properties: { sheetId: 77, title: "Inventario 2026" } }] };
  const elegir = (gid) =>
    correr("elegir-pestania.js", { entrada: items(hojas), nodos: { "Datos de la configuración": items({ ...config, gid }) } })[0].json;
  assert.deepEqual(elegir(""), { hoja: "'Inventario 2026'", titulo: "Inventario 2026" });
  assert.equal(elegir("0").hoja, "'Ventas'");
  assert.throws(
    () => correr("elegir-pestania.js", { entrada: items({ sheets: [] }), nodos: { "Datos de la configuración": items(config) } }),
    /^Error: vz: /,
  );
});

const nodos = {
  "Datos de la configuración": items(config),
  "Elegir la pestaña": items({ hoja: "'Stock'", titulo: "Stock" }),
};
const planear = (values) => correr("que-reponer.js", { entrada: items({ values }), nodos })[0].json;
const planilla = [
  ["Producto", "Stock", "Mínimo", "Proveedor"],
  ["Tornillo autoperforante", 4, 10, "Distribuidora Los Andes"],
  ["Taco Fischer N° 8", 25, 10, "Distribuidora Los Andes"],
  ["Mecha para concreto 6 mm", 0, 5, "Ferretería Mayorista Sur"],
  ["Cinta aisladora", 12, 12, "Ferretería Mayorista Sur"],
  ["Pintura látex 20 l", "2,5", "3", ""], // escrito como texto, sin proveedor
  ["Lija al agua", 8, "", "Abrasivos SA"], // sin mínimo
  ["", 1, 5, "X"], // sin producto
  [],
];

prueba("qué reponer: stock ≤ mínimo, agrupado por proveedor", () => {
  const plan = planear(planilla);
  assert.equal(plan.revisados, 6);
  assert.equal(plan.sinMinimo, 1);
  assert.equal(plan.cantidad, 4);
  assert.equal(plan.sinStock, 1);
  assert.equal(plan.proveedores, 3);
  assert.equal(plan.asunto, "Stock bajo: 4 productos para reponer (1 sin stock)");
  const texto = plan.texto;
  assert.match(texto, /^Hola:\n\nEstos productos llegaron a su stock mínimo:\n\nDistribuidora Los Andes\n• Tornillo autoperforante: quedan 4 \(mínimo 10\)\n\nFerretería Mayorista Sur\n• Mecha para concreto 6 mm: sin stock \(mínimo 5\)\n• Cinta aisladora: quedan 12 \(mínimo 12\)\n\nSin proveedor en la planilla\n• Pintura látex 20 l: quedan 2,5 \(mínimo 3\)\n/);
  assert.doesNotMatch(texto, /Taco|Lija/);
  assert.match(texto, /pestaña «Stock»/);
  assert.match(texto, /Aviso automático de Ferretería Norte\.$/);
});

prueba("qué reponer: un solo producto y nada para reponer", () => {
  assert.equal(planear(planilla.slice(0, 2)).asunto, "Stock bajo: Tornillo autoperforante");
  const nada = planear([planilla[0], planilla[2]]);
  assert.equal(nada.cantidad, 0);
  assert.equal(nada.revisados, 1);
});

prueba("qué reponer: columnas con otros nombres y código", () => {
  const plan = planear([
    ["Código", "Artículo", "Cantidad", "Stock mínimo"],
    ["A-1", "Clavos", 1, 2],
  ]);
  assert.match(plan.texto, /• Clavos \(A-1\): quedan 1 \(mínimo 2\)/);
});

prueba("qué reponer: sin las columnas que hacen falta avisa", () => {
  assert.throws(() => planear([["Producto", "Precio"], ["X", 1]]), /^Error: vz: .*faltan las columnas «Stock» y «Mínimo»/);
  assert.throws(() => planear([["Producto", "Stock"], ["X", 1]]), /^Error: vz: .*falta la columna «Mínimo»/);
});

prueba("vencimientos y diferencias de inventario (#49, #50)", () => {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const dia = (n) => {
    const d = new Date(`${hoy}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const serie = (iso) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000);
  const hoja = [
    ["Producto", "Stock", "Mínimo", "Proveedor", "Vence", "Contado", "Costo"],
    ["Yogur (lote 12)", 6, 2, "Lácteos SA", serie(dia(3)), "", 500], // vence en 3 días
    ["Leche (lote 9)", 4, 2, "Lácteos SA", dia(-1).split("-").reverse().join("/"), "", 300], // ya venció (texto DD/MM/AAAA)
    ["Queso", 10, 2, "Lácteos SA", serie(dia(40)), 8, 2000], // lejos de vencer; faltan 2 en el conteo
    ["Manteca", 0, 2, "Lácteos SA", serie(dia(1)), "", 800], // vence pero sin stock: no; sí para reponer
    ["Crema", 5, 2, "Lácteos SA", "", 5, 900], // contado igual: nada
  ];
  const plan = planear(hoja);
  assert.deepEqual([plan.cantidad, plan.vencimientos, plan.diferencias, plan.hayAlgo], [1, 2, 1, true]);
  assert.equal(plan.asunto, "Stock: 1 para reponer, 2 vencimientos, 1 diferencia de inventario");
  assert.match(plan.texto, /Vencimientos \(los próximos 15 días y lo vencido con stock\):\n• Leche \(lote 9\): venció el \d\d\/\d\d\/\d{4} — quedan 4\n• Yogur \(lote 12\): vence el \d\d\/\d\d\/\d{4} \(en 3 días\) — quedan 6/);
  assert.match(plan.texto, /Diferencias de inventario \(lo contado contra lo anotado\):\n• Queso: contaste 8, la planilla dice 10 \(faltan 2, \$ 4\.000\)\nEn total, faltan \$ 4\.000 en mercadería\.\nCuando corrijas el stock, borrá lo que anotaste en «Contado»\./);
  assert.match(plan.texto, /Mientras sigan así, te lo vamos a recordar cada día\./);
  // Con 0 días no se avisan vencimientos; sin nada para reponer, el aviso sale igual por lo demás.
  const sinVencer = correr("que-reponer.js", {
    entrada: items({ values: hoja.filter((_, i) => i !== 4) }),
    nodos: { ...nodos, "Datos de la configuración": items({ ...config, diasVencimiento: 0 }) },
  })[0].json;
  assert.deepEqual([sinVencer.cantidad, sinVencer.vencimientos, sinVencer.diferencias, sinVencer.asunto], [0, 0, 1, "Stock: 1 diferencia de inventario"]);
  assert.doesNotMatch(sinVencer.texto, /stock mínimo/);
  // Singular: «falta 1» (lo vimos en la prueba con Google).
  assert.match(planear([hoja[0], ["Pipeta", 3, 2, "", "", 2, 900]]).texto, /contaste 2, la planilla dice 3 \(falta 1, \$ 900\)/);
});

prueba("armar el detalle", () => {
  const detalle = (plan) =>
    correr("armar-detalle.js", { nodos: { ...nodos, "Qué reponer": items(plan) } })[0].json;
  assert.deepEqual(detalle(planear(planilla)), {
    resultado: "ok",
    detalle:
      "6 productos revisados: 4 para reponer (1 sin stock). Aviso enviado a 2 destinatarios. 1 producto no tiene el mínimo cargado en la planilla.",
  });
  assert.equal(detalle(planear([planilla[0], planilla[2]])).detalle, "1 producto revisado: no hay nada para reponer.");
});

terminar();
