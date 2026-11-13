// Prueba el código de los nodos Code con una planilla de precios simulada.
//   node n8n/fuentes/precios-dolar/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P", gid: "", cotizacion: "blue", umbral: "2", margen: "0", redondeo: "100",
  avisar: "si", destinatarios: "yo@empresa.com", empresa: "Muebles Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

const calcular = (filas, { venta = 1500, cambios = {} } = {}) => {
  const c = { ...config, ...cambios };
  const pedido = correr("planilla-a-leer.js", { nodos: { "Datos de la configuración": items(c) } });
  assert.deepEqual(pedido[0].json, { id: c.planilla });
  return correr("calcular.js", {
    entrada: items(grilla({ Precios: filas })),
    nodos: {
      "Datos de la configuración": items(c),
      "Pedir la cotización": items({ moneda: "USD", casa: c.cotizacion, compra: venta - 20, venta }),
    },
  })[0].json;
};
const celdas = (r) => Object.fromEntries(r.cuerpo.data.map((d) => [d.range, d.values[0][0]]));

prueba("la primera vez: agrega las columnas y calcula todo", () => {
  const r = calcular([
    ["Producto", "Precio USD", "Margen"],
    ["Silla", 50, ""],
    ["Mesa", 120.5, 30],
    ["Sin precio", "", ""],
  ]);
  assert.equal(r.hayCambios, true);
  assert.equal(r.avisar, true);
  assert.equal(r.cuerpo.valueInputOption, "USER_ENTERED");
  const c = celdas(r);
  assert.equal(c["'Precios'!D1"], "Precio en pesos");
  assert.equal(c["'Precios'!E1"], "Dólar usado");
  assert.equal(c["'Precios'!F1"], "Actualizado el");
  // 50 × 1500 = 75.000; 120,5 × 1500 × 1,3 = 234.975 → hacia arriba a $ 100: 235.000.
  assert.equal(c["'Precios'!D2"], 75000);
  assert.equal(c["'Precios'!D3"], 235000);
  assert.equal(c["'Precios'!E2"], 1500);
  assert.equal(c["'Precios'!F3"], hoy);
  assert.equal(c["'Precios'!D4"], undefined);
  assert.equal(r.detalle, "Actualizamos 2 precios con el dólar blue a $ 1.500. 2 no tenían precio en pesos todavía.");
  assert.match(r.texto, /• Mesa: nuevo → \$ 235\.000 \(U\$S 120,5 \+ 30%\)/);
});

const CON_PRECIOS = [
  ["Producto", "Precio USD", "Precio", "Dólar usado", "Actualizado el", "Actualizar"],
  ["Silla", 50, 75000, 1500, "2026-11-01", ""],
  ["Mesa", 100, 150000, 1500, "2026-11-01", "No"],
  ["Lámpara", 20, 30000, 1500, "2026-11-01", ""],
];

prueba("si el dólar se movió menos que el umbral, no toca nada", () => {
  const r = calcular(CON_PRECIOS, { venta: 1520 });
  assert.equal(r.hayCambios, false);
  assert.equal(r.avisar, false);
  assert.equal(r.resultado, "ok");
  assert.equal(r.detalle, "El dólar blue está a $ 1.520 (antes $ 1.500, +1,3%): no cambió lo suficiente, tus precios quedan como están.");
});

prueba("con el mismo dólar que la última vez, lo dice así", () => {
  assert.equal(calcular(CON_PRECIOS, { venta: 1500 }).detalle, "El dólar blue sigue a $ 1.500, como la última vez: tus precios quedan como están.");
});

prueba("si se movió más que el umbral, actualiza (salvo las que dicen «No»)", () => {
  const r = calcular(CON_PRECIOS, { venta: 1560 });
  const c = celdas(r);
  assert.equal(c["'Precios'!C2"], 78000);
  assert.equal(c["'Precios'!D2"], 1560);
  assert.equal(c["'Precios'!C3"], undefined); // «No» en Actualizar
  assert.equal(c["'Precios'!C4"], 31200);
  assert.equal(r.asunto, "Actualizamos 2 precios con el dólar blue ($ 1.560)");
  assert.match(r.texto, /• Silla: \$ 75\.000 → \$ 78\.000 \(U\$S 50\)/);
});

prueba("si cambió el precio en dólares de una fila, se recalcula aunque el dólar sea el mismo", () => {
  const filas = CON_PRECIOS.map((f) => [...f]);
  filas[3][1] = 25; // Lámpara: 20 → 25 dólares
  const r = calcular(filas, { venta: 1500 });
  const c = celdas(r);
  assert.deepEqual(Object.keys(c).filter((k) => k.includes("!C")), ["'Precios'!C4"]);
  assert.equal(c["'Precios'!C4"], 37500);
});

prueba("un salto muy grande del dólar no toca los precios y avisa", () => {
  const r = calcular(CON_PRECIOS, { venta: 3000 });
  assert.equal(r.hayCambios, false);
  assert.equal(r.avisar, true);
  assert.equal(r.resultado, "error");
  assert.match(r.detalle, /^El dólar blue figura a \$ 3\.000 y la última vez usamos \$ 1\.500 \(\+100%\)\. Es un salto muy grande/);
});

prueba("sin aviso por mail, sin cotización y planilla sin columna en dólares", () => {
  assert.equal(calcular(CON_PRECIOS, { venta: 1600, cambios: { avisar: "" } }).avisar, false);
  assert.throws(() => calcular(CON_PRECIOS, { venta: 0 }), /vz: No pudimos ver la cotización del dólar blue/);
  assert.throws(() => calcular([["Producto", "Precio"]]), /vz: A la planilla de precios le falta «Precio USD»/);
  const vacia = calcular([["Producto", "Precio USD"]]);
  assert.equal(vacia.detalle, "Tu planilla de precios no tiene productos con precio en dólares: no había nada para actualizar.");
  // Cotización desconocida: se usa la oficial.
  assert.match(calcular(CON_PRECIOS, { venta: 1600, cambios: { cotizacion: "otra" } }).detalle, /dólar oficial/);
});

terminar();
