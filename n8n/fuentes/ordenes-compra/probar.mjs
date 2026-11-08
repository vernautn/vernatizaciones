// Prueba el código de los nodos Code con planillas de stock, ventas y órdenes simuladas.
//   node n8n/fuentes/ordenes-compra/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planillaStock: "S",
  gidStock: "",
  planillaOrdenes: "O",
  gidOrdenes: "",
  planillaVentas: "V",
  gidVentas: "",
  diasEntrega: 7,
  diasCobertura: 14,
  hora: 0,
  destinatarios: "yo@empresa.com",
  asunto: "Pedido N° {numero} de {empresa}",
  texto: "Hola {proveedor}:\n\nTe pedimos:\n\n{detalle}\n\nConfirmanos la entrega, por favor.\n\n{empresa}",
  empresa: "Pet Shop Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const celdas = (data) => Object.fromEntries(data.map((d) => [d.range, d.values[0][0]]));

const STOCK = [
  ["Producto", "Stock", "Mínimo", "Proveedor", "Mail del proveedor", "Costo", "Pedir de a"],
  // Al mínimo: se repone (sin ventas, el doble del mínimo).
  ["Pipeta", 2, 5, "Distri Norte", "ventas@distrinorte.com", 1000, ""],
  // Sobre el mínimo, pero se vende 2 por día y quedan 10: se termina en 5 días (antes de los 7 de entrega).
  ["Alimento balanceado 15 kg", 10, 3, "Distri Norte", "", 20000, 4],
  // Bien de stock: no.
  ["Correa", 30, 5, "Correas SA", "correas@ejemplo.com", 500, ""],
  // Al mínimo pero ya está en una orden abierta: no se vuelve a pedir.
  ["Arena sanitaria", 1, 4, "Correas SA", "", 800, ""],
  // Sin proveedor.
  ["Hueso", 0, 2, "", "", "", ""],
];
// 2 alimentos por día durante los últimos 14 días (desde la primera venta).
const VENTAS = [["Fecha", "Producto", "Cantidad"], ...Array.from({ length: 14 }, (_, i) => [dia(-i), "Alimento balanceado 15 kg", 2])];
const ORDENES = [
  ["N°", "Fecha", "Proveedor", "Mail", "Detalle", "Total estimado", "Estado", "Enviada el", "Llega el", "Recibida el", "Comentario"],
  ["1", dia(-3), "Correas SA", "", "4 x Arena sanitaria", 3200, "Enviada", dia(-3), dia(4), "", ""],
  ["2", dia(-20), "Distri Norte", "", "10 x Collar", 10000, "Enviada", dia(-20), dia(-2), "", ""],
  ["3", dia(-1), "Correas SA", "", "5 x Correa", "", "Enviar", "", "", "", ""],
  ["", dia(-1), "Nuevo Proveedor", "", "2 x Bozal", "", "Enviar", "", "", "", ""],
];
const planear = (cambios = {}, { stock = STOCK, ventas = VENTAS, ordenes = ORDENES } = {}) => {
  const c = { ...config, ...cambios };
  const pedidos = correr("planillas-a-leer.js", { entrada: items(c) });
  const hojas = { stock: grilla({ Stock: stock }), ordenes: grilla({ Órdenes: ordenes }), ventas: grilla({ Ventas: ventas }) };
  return correr("que-hacer.js", {
    entrada: items(...pedidos.map((p) => hojas[p.json.papel])),
    nodos: { "Datos de la configuración": items(c), "Planillas a leer": pedidos },
  })[0].json;
};
const HOJA = "'Órdenes'";

prueba("borradores: lo que llega al mínimo o se termina antes de que llegue, por proveedor", () => {
  const plan = planear();
  assert.deepEqual(plan.borradores.map((b) => [b.fila, b.numero, b.proveedor, b.mail, b.detalle, b.total]), [
    // Pipeta: 2 * 5 - 2 = 8. Alimento: 2/día × (7 + 14) = 42 - 10 = 32, de a 4 → 32.
    [6, "5", "Distri Norte", "ventas@distrinorte.com", "8 x Pipeta\n32 x Alimento balanceado 15 kg", 648000],
    [7, "6", "Sin proveedor", "", "4 x Hueso", null],
  ]);
  assert.match(plan.borradores[0].comentario, /Alimento balanceado 15 kg: quedan 10 \(mínimo 3\); vendés ~14 por semana, te alcanza para ~5 días/);
  assert.equal(plan.claveBorradores, `borradores-${hoy.replace(/-/g, "_")}`);
  const aviso = plan.extras.find((e) => e.estado === "borradores");
  assert.equal(aviso.asunto, "2 órdenes de compra para revisar");
  assert.match(aviso.texto, /N° 5 — Distri Norte \(total estimado \$ 648\.000\):\n• 8 x Pipeta \(quedan 2 \(mínimo 5\)\)/);
  assert.match(aviso.texto, /N° 6 — Sin proveedor — sin mail del proveedor:/);
  assert.match(aviso.texto, /recién ahí se las mandamos a cada proveedor/);
  // Sin ventas: el alimento no llega al mínimo, no se pide.
  assert.deepEqual(planear({ planillaVentas: "" }).borradores[0].detalle, "8 x Pipeta");
  // Antes de la hora elegida: ningún borrador.
  assert.equal(planear({ hora: 24 }).borradores.length, 0);
});

prueba("órdenes para mandar, sin mail del proveedor y atrasadas", () => {
  const plan = planear();
  assert.deepEqual(plan.avisos.map((a) => [a.fila, a.numero, a.para, a.asunto, a.llega]), [
    [4, "3", "correas@ejemplo.com", "Pedido N° 3 de Pet Shop Sur", dia(7)],
  ]);
  assert.equal(plan.avisos[0].texto, "Hola Correas SA:\n\nTe pedimos:\n\n• 5 x Correa\n\nConfirmanos la entrega, por favor.\n\nPet Shop Sur");
  assert.match(plan.avisos[0].clave, /^orden-3-[0-9a-f]{8}$/);
  const c = celdas(plan.cambios);
  // La de «Nuevo Proveedor» no tiene mail: queda en «Revisar» con N° 4.
  assert.deepEqual([c[`${HOJA}!A5`], c[`${HOJA}!G5`]], ["4", "Revisar"]);
  assert.match(c[`${HOJA}!K5`], /falta el mail del proveedor/);
  const atrasada = plan.extras.find((e) => e.estado === "atrasada");
  assert.equal(atrasada.asunto, "La orden de compra N° 2 a Distri Norte está atrasada");
  assert.match(atrasada.texto, /tenía que llegar el \d\d\/\d\d\/\d{4} \(hace 2 días\)/);
  assert.throws(() => planear({}, { stock: [["Producto", "Stock"]] }), /vz: En tu planilla de stock falta «Mínimo»/);
});

prueba("a la planilla: lo que salió, lo que ya había salido y los borradores una vez por día", () => {
  const plan = planear();
  const nuevas = [plan.claveBorradores, plan.avisos[0].clave];
  const juntar = (enviados, nuevasClaves) =>
    correr("juntar-cambios.js", {
      nodos: {
        "Qué hacer": items(plan),
        "Resultado de los envíos": items({ enviados, fallidos: [], claves: "" }),
        "Filtrar los ya avisados": items({ nuevas: nuevasClaves }),
      },
    })[0].json;
  const j = juntar([plan.avisos[0]], nuevas);
  const c = celdas(j.cuerpo.data);
  assert.deepEqual([c[`${HOJA}!G4`], c[`${HOJA}!H4`], c[`${HOJA}!I4`], c[`${HOJA}!D4`]], ["Enviada", hoy, dia(7), "correas@ejemplo.com"]);
  assert.deepEqual([c[`${HOJA}!A6`], c[`${HOJA}!C6`], c[`${HOJA}!E6`], c[`${HOJA}!F6`], c[`${HOJA}!G6`]], [
    "5", "Distri Norte", "8 x Pipeta\n32 x Alimento balanceado 15 kg", 648000, "Revisar",
  ]);
  assert.equal(j.conBorradores, true);
  // Los borradores ya se armaron hoy: no se repiten. La orden no salió ni había salido: sigue en «Enviar».
  const otra = juntar([], [plan.avisos[0].clave]);
  const c2 = celdas(otra.cuerpo.data);
  assert.deepEqual([c2[`${HOJA}!A6`], c2[`${HOJA}!G4`], otra.conBorradores], [undefined, undefined, false]);
});

prueba("armar el detalle", () => {
  const plan = planear();
  const d = correr("armar-detalle.js", {
    nodos: {
      "Qué hacer": items(plan),
      "Resultado de los envíos": items({ enviados: [plan.avisos[0], plan.extras.find((e) => e.estado === "atrasada")], fallidos: [], claves: "x" }),
      "Juntar los cambios": items({ conBorradores: true }),
    },
  })[0].json;
  assert.equal(
    d.detalle,
    "Armamos 2 borradores para revisar: N° 5 (Distri Norte) y N° 6 (Sin proveedor). Mandamos la orden N° 3 (Correas SA). Te avisamos que está atrasada la orden N° 2. Para revisar: N° 4 (Nuevo Proveedor): falta el mail del proveedor.",
  );
});

terminar();
