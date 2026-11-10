// Prueba el código de los nodos de «Control de gastos» con datos simulados.
//   node n8n/fuentes/control-gastos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => new Date(Date.parse(`${hoy}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const config = {
  gastos: "G", gastosGid: "", ordenes: "", ordenesGid: "", precios: "", preciosGid: "", presupuesto: "", presupuestoGid: "",
  tolerancia: "", aumento: "", avisoPresupuesto: "", destinatarios: "vos@empresa.com", empresa: "Panadería Sol",
};
const TITULOS = ["Fecha de carga", "Proveedor", "CUIT", "Comprobante", "Fecha", "Vencimiento", "Monto", "PDF", "Categoría"];
const gasto = (proveedor, comprobante, fecha, monto, categoria = "Mercadería", cuit = "") => [fecha, proveedor, cuit, comprobante, fecha, "", monto, "", categoria];

/** Corre «Qué revisar» con las planillas { papel: { pestaña: filas } } y la configuración. */
function revisar(planillas, extra = {}) {
  const cfg = { ...config, ...extra };
  const pedidos = Object.keys(planillas).map((papel) => ({ papel, id: papel }));
  return correr("que-revisar.js", {
    entrada: items(...Object.values(planillas).map((p) => grilla(p))),
    nodos: { "Datos de la configuración": items(cfg), "Planillas a leer": items(...pedidos) },
  })[0].json;
}
const textos = (r, seccion) => r.hallazgos.filter((h) => h.seccion === seccion).map((h) => h.texto);

prueba("planillas a leer: solo las elegidas", () => {
  const salida = correr("planillas-a-leer.js", { entrada: items({ ...config, presupuesto: "P" }) });
  assert.deepEqual(salida.map((x) => x.json), [{ papel: "gastos", id: "G" }, { papel: "presupuesto", id: "P" }]);
});

prueba("repetidas: la misma factura escrita distinto, montos distintos y sin número", () => {
  const r = revisar({
    gastos: {
      Gastos: [
        TITULOS,
        gasto("Distribuidora Los Andes SRL", "Factura B 0003-00012345", dia(-5), 184250, "Mercadería", "30-71234567-8"),
        gasto("Los Andes S.R.L.", "FC B 3-12345", dia(-2), 184250, "Mercadería", "30712345678"),
        gasto("Gas del Sur SA", "Factura A 0001-00000099", dia(-3), 52000, "Servicios"),
        gasto("Gas del Sur", "Factura A 1-99", dia(-1), 25000, "Servicios"),
        gasto("Kiosco Juan", "", dia(-4), 1500, "Otros"),
        gasto("Kiosco Juan", "", dia(-4), 1500, "Otros"),
        // Viejas (más de 90 días): no se avisan.
        gasto("Imprenta", "Factura C 0002-00000010", dia(-200), 9000, "Publicidad"),
        gasto("Imprenta", "Factura C 0002-00000010", dia(-150), 9000, "Publicidad"),
      ],
    },
  });
  assert.deepEqual(textos(r, "repetidas"), [
    "Factura B 0003-00012345 de Distribuidora Los Andes SRL por $ 184.250 está dos veces (filas 2 y 3).",
    "Factura A 0001-00000099 de Gas del Sur SA aparece con montos distintos: $ 52.000 en la fila 4 y $ 25.000 en la fila 5. Revisá cuál está bien.",
    `Kiosco Juan: 2 facturas sin número del ${dia(-4).split("-").reverse().join("/")} por $ 1.500 (filas 6 y 7). ¿Es la misma cargada dos veces?`,
  ]);
  assert.equal(r.resumen.repetidas, 3);
  assert.equal(r.ids.split(",").length, 3);
  // Las claves solo llevan lo permitido por /api/n8n/nuevos.
  for (const h of r.hallazgos) assert.match(h.clave, /^[A-Za-z0-9_-]{1,100}$/);
  // Sin órdenes ni precios ni presupuesto, no se anota nada.
  assert.deepEqual([r.ordenes.hayQueAnotar, r.presupuesto.hayQueAnotar, r.resumen.ordenes], [false, false, null]);
});

prueba("repetidas: la misma clave todos los días (para avisar una sola vez)", () => {
  const planilla = { gastos: { Gastos: [TITULOS, gasto("X SA", "Factura A 0001-00000001", dia(-1), 10), gasto("X SA", "Factura A 1-1", dia(-1), 10)] } };
  assert.equal(revisar(planilla).ids, revisar(planilla).ids);
  // Con una fila más arriba (las filas se corren), la clave sigue igual.
  const corrida = { gastos: { Gastos: [TITULOS, gasto("Otro", "Factura B 0009-00000001", dia(-1), 5), ...planilla.gastos.Gastos.slice(1)] } };
  assert.equal(revisar(corrida).hallazgos.at(-1).clave, revisar(planilla).hallazgos[0].clave);
});

const ORDENES = ["N°", "Fecha", "Proveedor", "Mail", "Detalle", "Total estimado", "Estado"];
prueba("órdenes: anota la factura en su orden y avisa diferencias y facturas sin orden", () => {
  const r = revisar({
    gastos: {
      Gastos: [
        TITULOS,
        gasto("Molinos del Sur SA", "Factura A 0004-00000100", dia(-3), 101000),
        gasto("Molinos del Sur S.A.", "Factura A 0004-00000101", dia(-2), 60000),
        gasto("Lácteos Norte", "Factura A 0007-00000500", dia(-1), 30000),
        gasto("Lácteos Norte", "Factura A 0007-00000501", dia(-1), 9000),
        gasto("Fletes Rápidos", "Factura C 0001-00000003", dia(-1), 8000, "Logística"),
        gasto("Lácteos Norte", "Nota de crédito A 0007-00000010", dia(-1), -500),
      ],
    },
    ordenes: {
      "Órdenes de compra": [
        [...ORDENES, "Factura"],
        [1, dia(-10), "Molinos del Sur", "m@x.com", "Harina x 40", 100000, "Recibida", ""],
        [2, dia(-6), "Molinos del Sur", "m@x.com", "Harina x 20", 50000, "Enviada", ""],
        [3, dia(-5), "Lácteos Norte", "l@x.com", "Leche", 30000, "Recibida", "Factura A 0007-00000500"],
        [4, dia(-4), "Lácteos Norte", "l@x.com", "Queso", 12000, "Revisar", ""],
      ],
    },
  }, { ordenes: "ordenes" });
  // Molinos 100: va a la orden 1 (1% de diferencia, dentro de la tolerancia). Molinos 101: a la 2 (+20%).
  // Lácteos 500 ya estaba anotada; la 501 no tiene orden enviada (la 4 está en «Revisar»). Fletes no usa órdenes.
  assert.deepEqual(textos(r, "ordenes"), [
    "Factura A 0004-00000101 de Molinos del Sur S.A. por $ 60.000 no coincide con la orden N° 2 (total estimado $ 50.000): +20%.",
    `Factura A 0007-00000501 de Lácteos Norte por $ 9.000 (${dia(-1).split("-").reverse().join("/")}) no tiene una orden de compra enviada o recibida.`,
  ]);
  assert.deepEqual(r.resumen.ordenes, { revisadas: 3, vinculadas: 2 });
  assert.deepEqual(r.ordenes.cuerpo.data, [
    { range: "'Órdenes de compra'!H2", values: [["Factura A 0004-00000100"]] },
    { range: "'Órdenes de compra'!H3", values: [["Factura A 0004-00000101"]] },
  ]);
});

prueba("órdenes: sin columna «Factura» la agrega; tolerancia propia", () => {
  const r = revisar({
    gastos: { Gastos: [TITULOS, gasto("Molinos", "Factura A 0004-00000100", dia(-3), 110000)] },
    ordenes: { Hoja: [ORDENES, [1, dia(-10), "Molinos", "", "", 100000, "Enviada"]] },
  }, { ordenes: "ordenes", tolerancia: "15" });
  assert.deepEqual(textos(r, "ordenes"), []);
  assert.deepEqual(r.ordenes.cuerpo.data, [
    { range: "'Hoja'!H1", values: [["Factura"]] },
    { range: "'Hoja'!H2", values: [["Factura A 0004-00000100"]] },
  ]);
  assert.throws(
    () => revisar({ gastos: { Gastos: [TITULOS] }, ordenes: { Hoja: [["N°", "Proveedor"]] } }, { ordenes: "ordenes" }),
    /vz: A la planilla de órdenes de compra le falta «Estado»/,
  );
});

const PRECIOS = ["Fecha", "Proveedor", "CUIT", "Comprobante", "Producto", "Cantidad", "Precio unitario"];
prueba("precios: avisa las subas mayores al % elegido", () => {
  const r = revisar({
    gastos: { Gastos: [TITULOS] },
    precios: {
      Precios: [
        PRECIOS,
        [dia(-40), "Los Andes SRL", "30712345678", "FC 1", "Harina 000 x 25 kg", 4, 12500],
        [dia(-3), "Los Andes", "30-71234567-8", "FC 2", "harina 000  x 25 kg", 2, 14000],
        [dia(-40), "Los Andes SRL", "30712345678", "FC 1", "Azúcar", 2, 9800],
        [dia(-3), "Los Andes SRL", "30712345678", "FC 2", "Azúcar", 2, 10100],
        [dia(-100), "Lácteos", "", "FC 9", "Leche", 10, 1000],
        [dia(-60), "Lácteos", "", "FC 10", "Leche", 10, 1500],
      ],
    },
  }, { precios: "precios" });
  assert.deepEqual(textos(r, "precios"), [
    `harina 000 x 25 kg (Los Andes): de $ 12.500 (${dia(-40).split("-").reverse().join("/")}) a $ 14.000 (${dia(-3).split("-").reverse().join("/")}), +12%.`,
  ]);
  assert.equal(r.resumen.precios.productos, 3);
  assert.equal(textos(revisar({ gastos: { Gastos: [TITULOS] }, precios: { P: [PRECIOS, [dia(-40), "A", "", "", "X", 1, 100], [dia(-1), "A", "", "", "X", 1, 103]] } }, { precios: "precios", aumento: "3" }), "precios").length, 1);
});

const PRESUPUESTO = ["Categoría", "Presupuesto mensual"];
prueba("presupuesto: lo gastado en el mes, el disponible y los avisos", () => {
  const mesPasado = `${hoy.slice(0, 7)}-01` > dia(-40) ? dia(-40) : dia(-40);
  const r = revisar({
    gastos: {
      Gastos: [
        TITULOS,
        gasto("Molinos", "Factura A 0004-00000100", hoy, 85000, "Mercadería"),
        gasto("Inmobiliaria", "Factura C 0001-00000001", hoy, 110000, "Alquiler"),
        gasto("Inmobiliaria", "Factura C 0001-00000000", mesPasado, 100000, "Alquiler"),
        gasto("Kiosco", "", hoy, 3000, "Otros"),
        gasto("Molinos", "Nota de crédito A 0004-00000001", hoy, -5000, "Mercadería"),
      ],
    },
    presupuesto: {
      Presupuesto: [PRESUPUESTO, ["Mercadería", 100000], ["Alquiler", 100000], ["Servicios", 50000], ["", 1000]],
    },
  }, { presupuesto: "presupuesto" });
  const mes = hoy.slice(0, 7);
  assert.equal(r.resumen.presupuesto.mes, mes);
  assert.deepEqual(textos(r, "presupuesto"), [
    "Mercadería: ya va el 80% del presupuesto del mes ($ 80.000 de $ 100.000; quedan $ 20.000).",
    "Alquiler: gastaste $ 110.000 de $ 100.000 (110%), $ 10.000 más de lo previsto para el mes.",
  ]);
  assert.deepEqual(r.presupuesto.cuerpo.data.slice(0, 3), [
    { range: "'Presupuesto'!C1", values: [["Gastado este mes"]] },
    { range: "'Presupuesto'!D1", values: [["Disponible"]] },
    { range: "'Presupuesto'!E1", values: [["% usado"]] },
  ]);
  assert.deepEqual(r.presupuesto.cuerpo.data.slice(3).map((c) => [c.range, c.values[0][0]]), [
    ["'Presupuesto'!C2", 80000], ["'Presupuesto'!D2", 20000], ["'Presupuesto'!E2", "80%"],
    ["'Presupuesto'!C3", 110000], ["'Presupuesto'!D3", -10000], ["'Presupuesto'!E3", "110%"],
    ["'Presupuesto'!C4", 0], ["'Presupuesto'!D4", 50000], ["'Presupuesto'!E4", "0%"],
  ]);
  assert.equal(r.resumen.presupuesto.sinPresupuesto, 3000);
  assert.equal(r.resumen.presupuesto.lineas, 3);
  // Las claves del presupuesto son por mes: el mes que viene se puede volver a avisar.
  assert.ok(r.hallazgos.filter((h) => h.seccion === "presupuesto").every((h) => h.clave.includes(mes.replace("-", "_"))));
});

prueba("presupuesto: lo que ya está al día no se vuelve a escribir; por área", () => {
  const r = revisar({
    gastos: { Gastos: [TITULOS, gasto("Molinos", "Factura A 0004-00000100", hoy, 50000)] },
    presupuesto: { P: [[...PRESUPUESTO, "Gastado este mes", "Disponible", "% usado"], ["Mercadería", 100000, 50000, 50000, 0.5]] },
  }, { presupuesto: "presupuesto" });
  assert.equal(r.presupuesto.hayQueAnotar, false);
  assert.deepEqual(r.hallazgos, []);
  assert.throws(
    () => revisar({ gastos: { Gastos: [TITULOS] }, presupuesto: { P: [["Área", "Presupuesto"], ["Ventas", 1000]] } }, { presupuesto: "presupuesto" }),
    /vz: Para el presupuesto, tu planilla de gastos necesita la columna «Área»\./,
  );
  const area = revisar({
    gastos: { Gastos: [[...TITULOS, "Área"], [...gasto("Molinos", "", hoy, 900), "Cocina"]] },
    presupuesto: { P: [["Área", "Presupuesto"], ["cocina", 1000]] },
  }, { presupuesto: "presupuesto" });
  assert.deepEqual(textos(area, "presupuesto"), ["cocina: ya va el 90% del presupuesto del mes ($ 900 de $ 1.000; quedan $ 100)."]);
});

prueba("gastos: sin las columnas que hacen falta, un error claro", () => {
  assert.throws(() => revisar({ gastos: { G: [["Fecha", "Detalle"]] } }), /vz: A tu planilla de gastos le falta «Proveedor» y «Monto»/);
});

// --- El aviso y el Historial ---
const revisado = {
  hallazgos: [
    { seccion: "repetidas", clave: "rep-1", texto: "Factura X está dos veces." },
    { seccion: "precios", clave: "precio-1", texto: "Harina subió." },
    { seccion: "presupuesto", clave: "presu-1", texto: "Alquiler pasado." },
  ],
  ids: "rep-1,precio-1,presu-1",
  ordenes: { hayQueAnotar: false },
  presupuesto: { hayQueAnotar: true },
  resumen: { facturas: 12, repetidas: 1, ordenes: null, precios: { productos: 8 }, presupuesto: { lineas: 3, sinPresupuesto: 0, mes: "2026-11" } },
};
prueba("aviso: solo lo nuevo, por sección", () => {
  const [{ json }] = correr("armar-aviso.js", {
    entrada: items({ nuevas: ["rep-1", "presu-1"] }),
    nodos: { "Qué revisar": items(revisado), "Datos de la configuración": items(config) },
  });
  assert.equal(json.asunto, "Control de gastos: 2 cosas para revisar");
  assert.equal(json.claves, "rep-1,presu-1");
  assert.match(json.texto, /Facturas que parecen repetidas:\n- Factura X está dos veces\.\n\nPresupuesto del mes:\n- Alquiler pasado\./);
  assert.doesNotMatch(json.texto, /Harina/);
  assert.match(json.texto, /Panadería Sol$/);
  const [{ json: nada }] = correr("armar-aviso.js", { entrada: items({ nuevas: [] }), nodos: { "Qué revisar": items(revisado), "Datos de la configuración": items(config) } });
  assert.deepEqual(nada, { nada: true, claves: "" });
});
prueba("detalle: las claves solo si el mail salió", () => {
  const aviso = { nada: false, cantidad: 2, claves: "rep-1,presu-1" };
  const detalle = (nodos) => correr("armar-detalle.js", { nodos: { "Qué revisar": items(revisado), ...nodos } })[0].json;
  const bien = detalle({ "Armar el aviso": items(aviso), Avisarte: items({ id: "m" }), "Anotar en el presupuesto": items({}) });
  assert.deepEqual(bien, {
    resultado: "ok",
    detalle: "Revisamos 12 facturas. Comparamos los precios de 8 productos. Presupuesto del mes al día (3 líneas). Te avisamos 2 cosas para revisar.",
    claves: "rep-1,presu-1",
  });
  const fallo = detalle({ "Armar el aviso": items(aviso), Avisarte: items({ error: { message: "403" } }), "Anotar en el presupuesto": items({ error: { message: "403" } }) });
  assert.equal(fallo.resultado, "error");
  assert.equal(fallo.claves, "");
  assert.match(fallo.detalle, /No pudimos actualizar tu planilla de presupuesto.*No pudimos mandarte el aviso con 2 cosas para revisar: lo volvemos a intentar mañana\.$/);
  assert.match(detalle({}).detalle, /Nada nuevo para revisar\.$/);
});

terminar();
