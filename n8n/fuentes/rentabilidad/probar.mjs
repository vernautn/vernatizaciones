// Prueba el código de los nodos Code con planillas de ventas y costos simuladas.
//   node n8n/fuentes/rentabilidad/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = { planillaVentas: "V", gidVentas: "", planillaCostos: "C", gidCostos: "", margenMinimo: "20", destinatarios: "yo@empresa.com", empresa: "Muebles Sur" };
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const [anio, mes] = hoy.split("-").map(Number);
const anterior = mes === 1 ? `${anio - 1}-12` : `${anio}-${String(mes - 1).padStart(2, "0")}`;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const nombreMes = `${MESES[Number(anterior.slice(5)) - 1]} de ${anterior.slice(0, 4)}`;

const COSTOS = [["Producto", "Stock", "Costo"], ["Silla de roble", 10, 10000], ["Mesa de roble", 2, 60000], ["Lustre", 5, 3000]];
const VENTAS = [
  ["Fecha", "Cliente", "Detalle", "Monto"],
  [`${anterior}-05`, "Ana", "2 x Silla de roble", 30000],
  [`${anterior}-09`, "Juan", "Mesa de roble", 55000], // por debajo del costo
  [`${anterior}-12`, "Rosa", "1 x Silla de roble\n1 x Lustre", 16000], // un monto para dos productos: se reparte por costo
  [`${anterior}-20`, "Leo", "Collar", 2000], // sin costo
  [`${hoy}`, "Este mes", "Mesa de roble", 90000], // no es del mes anterior
];
const calcular = (ventas = VENTAS, costos = COSTOS, cambios = {}) => {
  const c = { ...config, ...cambios };
  const pedidos = correr("planillas-a-leer.js", { entrada: items(c) });
  const hojas = { ventas: grilla({ Ventas: ventas }), costos: grilla({ Stock: costos }) };
  return correr("calcular.js", {
    entrada: items(...pedidos.map((p) => hojas[p.json.papel])),
    nodos: { "Datos de la configuración": items(c), "Planillas a leer": pedidos },
  })[0].json;
};

prueba("rentabilidad del mes anterior por producto", () => {
  const r = calcular();
  assert.equal(r.hayVentas, true);
  assert.equal(r.asunto, `Rentabilidad por producto: ${nombreMes}`);
  assert.match(r.texto, new RegExp(`en ${nombreMes} \\(4 ventas, \\$ 103\\.000 en total\\)`));
  // Silla: 30.000 + 16.000 × 10.000/13.000 = 42.307,69; costo 30.000. Lustre: 3.692,31; costo 3.000. Mesa: 55.000; costo 60.000.
  assert.match(r.texto, /Con costo cargado: vendiste \$ 101\.000, te costó \$ 93\.000 y ganaste \$ 8\.000 \(7,9%\)\./);
  assert.match(r.texto, /Los que más ganancia te dejaron:\n• Silla de roble: 3 u\. · vendiste \$ 42\.307,69 · costo \$ 30\.000 · ganancia \$ 12\.307,69 \(29,1%\)\n• Lustre: 1 u\./);
  assert.match(r.texto, /⚠ Vendidos por debajo del costo:\n• Mesa de roble: 1 u\. · vendiste \$ 55\.000 · costo \$ 60\.000 · pérdida \$ 5\.000 \(-9,1%\)/);
  assert.match(r.texto, /Con margen bajo \(menos del 20%\):\n• Lustre: .*\(18,8%\)/);
  assert.match(r.texto, /Sin costo cargado \(no entran en la cuenta\): Collar \(\$ 2\.000\)\./);
  assert.match(r.texto, /1 venta tenía varios productos con un solo monto: lo repartimos según el costo de cada uno/);
  assert.equal(r.detalle, `Rentabilidad de ${nombreMes}: 3 productos con costo, ganancia $ 8.000 (7,9%). 1 producto se vendió por debajo del costo. 1 producto no tiene costo.`);
});

prueba("con columna «Cantidad», sin ventas en el mes y planillas incompletas", () => {
  const conCantidad = calcular([["Fecha", "Producto", "Cantidad", "Total"], [`${anterior}-03`, "Silla de roble", 4, 60000]]);
  assert.match(conCantidad.texto, /• Silla de roble: 4 u\. · vendiste \$ 60\.000 · costo \$ 40\.000 · ganancia \$ 20\.000 \(33,3%\)/);
  const nada = calcular([VENTAS[0], VENTAS[5]]);
  assert.equal(nada.hayVentas, false);
  assert.equal(nada.detalle, `No hubo ventas en ${nombreMes}: no te mandamos el reporte.`);
  assert.throws(() => calcular(VENTAS, [["Producto", "Stock"]]), /vz: La planilla de costos necesita las columnas «Producto» y «Costo»/);
  assert.throws(() => calcular([["Fecha", "Detalle"]]), /vz: En tu planilla de ventas falta «Monto»/);
});

terminar();
