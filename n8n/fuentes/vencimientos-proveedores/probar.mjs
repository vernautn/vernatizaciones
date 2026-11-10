// Prueba el código de los nodos Code con una planilla de gastos simulada.
//   node n8n/fuentes/vencimientos-proveedores/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = { planilla: "P1", gid: "", diasAntes: 3, destinatarios: "yo@empresa.com", empresa: "Ferretería Norte" };
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const serial = (iso) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000;
const planear = (values) =>
  correr("que-vence.js", { entrada: items({ values }), nodos: { "Datos de la configuración": items(config) } })[0].json;

// Como la que llena «Facturas recibidas a planilla», más una columna Estado.
const encabezados = ["Fecha de carga", "Proveedor", "CUIT", "Comprobante", "Fecha", "Vencimiento", "Monto", "PDF"];
const fila = (proveedor, vto, monto, estado) => [hoy, proveedor, "30712345678", "Factura A 0001-00000001", hoy, vto, monto, "https://drive.google.com/x", ...(estado === undefined ? [] : [estado])];

prueba("qué vence: hoy, próximos días y vencidas sin pagar (con columna Estado)", () => {
  const plan = planear([
    [...encabezados, "Estado"],
    fila("Los Andes", serial(dia(0)), 184250, ""),
    fila("Mayorista Sur", serial(dia(2)), 50000, "Pendiente"),
    fila("Pagada SA", serial(dia(1)), 1000, "Pagada"),
    fila("Rechazada SA", serial(dia(1)), 2000, "Rechazada"),
    fila("Atrasada SRL", serial(dia(-20)), 30000, ""),
    fila("Lejos SA", serial(dia(10)), 9000, ""),
  ]);
  assert.deepEqual([plan.revisadas, plan.hoy, plan.proximas, plan.vencidas, plan.cantidad], [6, 1, 1, 1, 3]);
  assert.equal(plan.asunto, "Hoy vence 1 factura de proveedores");
  assert.match(plan.texto, /^Vencen hoy \(\$ 184\.250\):\n• Los Andes — Factura A 0001-00000001 — \$ 184\.250 — vence el \d{2}\/\d{2}\/\d{4}\n  https:\/\/drive\.google\.com\/x/);
  assert.match(plan.texto, /Vencen en los próximos 3 días \(\$ 50\.000\):\n• Mayorista Sur/);
  assert.match(plan.texto, /Vencidas sin marcar como pagadas \(\$ 30\.000\):\n• Atrasada SRL/);
  assert.doesNotMatch(plan.texto, /Pagada SA|Rechazada SA|Lejos SA/);
});

prueba("qué vence: sin columna Estado, de las vencidas solo la última semana", () => {
  const plan = planear([encabezados, fila("Reciente", dia(-3), 100), fila("Vieja", dia(-30), 100)]);
  assert.equal(plan.vencidas, 1);
  assert.match(plan.texto, /Vencidas en la última semana .*\n• Reciente/);
  assert.match(plan.texto, /Si sumás una columna «Estado»/);
  assert.throws(() => planear([["Proveedor", "Monto"], ["X", 1]]), /^Error: vz: .*«Vencimiento»/);
});

prueba("armar el detalle", () => {
  const detalle = (plan) => correr("armar-detalle.js", { nodos: { "Qué vence": items(plan) } })[0].json.detalle;
  assert.equal(
    detalle({ revisadas: 34, diasAntes: 3, hoy: 1, proximas: 2, vencidas: 1 }),
    "Revisamos 34 facturas: 1 vence hoy, 2 en los próximos 3 días y 1 vencida sin pagar. Aviso enviado.",
  );
  assert.equal(detalle({ revisadas: 1, diasAntes: 5, hoy: 0, proximas: 0, vencidas: 0 }), "Revisamos 1 factura: no hay nada por vencer en los próximos 5 días.");
});

terminar();
