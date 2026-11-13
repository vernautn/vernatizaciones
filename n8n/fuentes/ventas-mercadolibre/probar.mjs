// Prueba el código de los nodos Code con ventas y planillas simuladas.
//   node n8n/fuentes/ventas-mercadolibre/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const ACTIVADA = Date.parse("2026-11-10T12:00:00Z") / 1000;
const config = { desde: ACTIVADA, cuenta: "123", planilla: "P", gid: "", stockMinimo: "2", emailAviso: "yo@empresa.com", empresa: "Muebles Sur" };
const datos = (c = {}) => ({ "Datos de la configuración": items({ ...config, ...c }) });

const orden = (id, cambios = {}) => ({
  id,
  status: "paid",
  date_created: "2026-11-12T17:40:00.000-03:00",
  date_closed: "2026-11-12T17:42:10.000-03:00",
  total_amount: 170000,
  buyer: { id: 9, nickname: "COMPRADOR123", first_name: "Ana", last_name: "Pérez" },
  order_items: [{ item: { id: "MLA1", title: "Silla de roble" }, quantity: 2 }],
  ...cambios,
});

prueba("la búsqueda arranca hace 3 días, o en la activación si es más nueva", () => {
  const [r] = correr("armar-busqueda.js", { nodos: datos({ desde: Math.floor(Date.now() / 1000) - 3600 }) });
  assert.match(r.json.desde, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.000-03:00$/);
  const hace = Date.parse(r.json.desde);
  assert.ok(Math.abs(hace - (Date.now() - 3600000)) < 5000);
  const [vieja] = correr("armar-busqueda.js", { nodos: datos({ desde: 1 }) });
  assert.ok(Math.abs(Date.parse(vieja.json.desde) - (Date.now() - 3 * 86400000)) < 5000);
});

prueba("ventas encontradas: pagadas, después de la activación, con fecha de Argentina", () => {
  const [r] = correr("ventas-encontradas.js", {
    entrada: items({
      results: [
        orden(1001),
        orden(1002, { buyer: { nickname: "JUAN99" }, order_items: [{ item: { id: "MLA2", title: "Mesa" }, quantity: 1 }, { item: { id: "MLA3", title: "=Lustre" }, quantity: 3 }], total_amount: 99000 }),
        orden(1003, { status: "cancelled" }),
        orden(1004, { date_created: "2026-11-01T10:00:00.000-03:00" }),
      ],
    }),
    nodos: datos(),
  });
  assert.equal(r.json.claves, "mlv-1001,mlv-1002");
  const [ana, juan] = r.json.ventas;
  assert.deepEqual({ ...ana, articulos: undefined }, { id: "1001", fecha: "2026-11-12 17:42", cliente: "Ana Pérez", detalle: "2 x Silla de roble", monto: 170000, articulos: undefined });
  assert.equal(juan.cliente, "JUAN99");
  assert.equal(juan.detalle, "1 x Mesa\n3 x =Lustre");
  assert.equal(correr("ventas-encontradas.js", { entrada: items({ results: [] }), nodos: datos() }).length, 0);

  const nuevas = correr("hay-nuevas.js", { entrada: items({ nuevas: ["mlv-1002"] }), nodos: { ...datos(), "Ventas encontradas": [r] } });
  assert.deepEqual(nuevas[0].json.ventas.map((v) => v.id), ["1002"]);
  assert.equal(nuevas[0].json.id, "P");
  assert.equal(correr("hay-nuevas.js", { entrada: items({ nuevas: [] }), nodos: { ...datos(), "Ventas encontradas": [r] } }).length, 0);
});

const ventas = [
  { id: "1001", fecha: "2026-11-12 17:42", cliente: "Ana Pérez", detalle: "2 x Silla de roble", monto: 170000, articulos: [{ id: "MLA1", cantidad: 2 }] },
  { id: "1002", fecha: "2026-11-12 18:00", cliente: "JUAN99", detalle: "1 x Mesa\n3 x =Lustre", monto: 99000, articulos: [{ id: "MLA2", cantidad: 1 }, { id: "MLA1", cantidad: 1 }] },
];
const filas = (pestanias) =>
  correr("armar-filas.js", { entrada: items(grilla(pestanias)), nodos: { ...datos(), "Ventas para cargar": items({ ventas }) } })[0].json;

prueba("las filas siguen los títulos de la planilla (o los del modelo si está vacía)", () => {
  const conTitulos = filas({ Ventas: [["Fecha", "Cliente", "Mail", "Detalle", "Monto", "Medio de pago", "N° de operación"]] });
  assert.equal(conTitulos.hoja, "'Ventas'");
  assert.deepEqual(conTitulos.cuerpo.values, [
    ["2026-11-12 17:42", "Ana Pérez", "", "2 x Silla de roble", 170000, "Mercado Libre", "'1001"],
    ["2026-11-12 18:00", "JUAN99", "", "1 x Mesa\n3 x =Lustre", 99000, "Mercado Libre", "'1002"],
  ]);
  assert.equal(conTitulos.ids, "MLA1,MLA2");
  const vacia = filas({ "Hoja 1": [] });
  assert.deepEqual(vacia.cuerpo.values[0], ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago", "N° de operación"]);
  assert.equal(vacia.cuerpo.values.length, 3);
  // Un texto que empieza con «=» no queda como fórmula.
  const formula = correr("armar-filas.js", {
    entrada: items(grilla({ Ventas: [["Fecha", "Cliente", "Detalle", "Monto"]] })),
    nodos: { ...datos(), "Ventas para cargar": items({ ventas: [{ ...ventas[0], detalle: "=HYPERLINK(1)" }] }) },
  })[0].json;
  assert.equal(formula.cuerpo.values[0][2], "'=HYPERLINK(1)");
});

prueba("el detalle y el aviso de stock bajo", () => {
  const detalle = (stock, c = {}, cuales = ventas) =>
    correr("armar-detalle.js", {
      entrada: items(...stock),
      nodos: { ...datos(c), "Ventas para cargar": items({ ventas: cuales }) },
    })[0].json;
  const stock = [
    { code: 200, body: { id: "MLA1", title: "Silla de roble", available_quantity: 1, permalink: "https://ml/MLA1" } },
    { code: 200, body: { id: "MLA2", title: "Mesa", available_quantity: 8 } },
  ];
  const r = detalle(stock);
  assert.equal(r.detalle, "Cargamos 2 ventas de Mercado Libre por $ 269.000 en total. 1 publicación quedó con pocas unidades: te avisamos por mail.");
  assert.equal(r.claves, "mlv-1001,mlv-1002");
  assert.equal(r.avisar, true);
  assert.equal(r.asunto, "Queda 1 de «Silla de roble» en Mercado Libre");
  assert.match(r.texto, /• Silla de roble: quedan 1\n  https:\/\/ml\/MLA1/);

  const una = detalle([{ error: { message: "403" } }], {}, [ventas[0]]);
  assert.equal(una.detalle, "Cargamos la venta de Ana Pérez por $ 170.000 (2 x Silla de roble).");
  assert.equal(una.avisar, false);
  assert.equal(detalle(stock, { stockMinimo: "0" }).avisar, false);
});

terminar();
