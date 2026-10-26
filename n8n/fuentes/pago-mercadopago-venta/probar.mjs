// Prueba el código de los nodos Code con pagos de Mercado Pago simulados.
//   node n8n/fuentes/pago-mercadopago-venta/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const ahora = Date.now();
const config = {
  desde: Math.floor((ahora - 3600_000) / 1000), // activada hace una hora
  cuenta: "111",
  planilla: "P1",
  gid: "",
  texto: "Hola {cliente}: recibimos tu pago de {monto} del {fecha} (operación {operacion}).\n\n{empresa}",
  empresa: "Ferretería Norte",
};
const hace = (minutos) => new Date(ahora - minutos * 60_000).toISOString();

prueba("armar la búsqueda: desde la activación, o los últimos 3 días", () => {
  const busqueda = (desde) =>
    correr("armar-busqueda.js", { nodos: { "Datos de la configuración": items({ ...config, desde }) } })[0].json.desde;
  assert.equal(busqueda(config.desde), new Date(config.desde * 1000).toISOString());
  const haceUnMes = Math.floor((ahora - 30 * 86400_000) / 1000);
  const tresDias = Date.parse(busqueda(haceUnMes));
  assert.ok(Math.abs(tresDias - (Date.now() - 3 * 86400_000)) < 5000);
});

// Un pago como lo devuelve /v1/payments/search.
const pago = (id, extra = {}) => ({
  id,
  status: "approved",
  operation_type: "regular_payment",
  collector_id: 111,
  payer: { id: 222, email: "martin@ejemplo.com", first_name: "Martín", last_name: "Gómez" },
  date_created: hace(12),
  date_approved: hace(10),
  transaction_amount: 24300,
  transaction_details: { net_received_amount: 23100.55 },
  currency_id: "ARS",
  payment_type_id: "account_money",
  payment_method_id: "account_money",
  installments: 1,
  description: "Pedido online",
  external_reference: "",
  additional_info: {},
  ...extra,
});
const nodosBusqueda = {
  "Datos de la configuración": items(config),
  "Armar la búsqueda": items({ desde: new Date(config.desde * 1000).toISOString() }),
};
const encontrar = (...paginas) =>
  correr("pagos-encontrados.js", { entrada: items(...paginas.map((results) => ({ results }))), nodos: nodosBusqueda });

prueba("pagos encontrados: solo ventas cobradas por la cuenta, desde la activación, del más viejo al más nuevo", () => {
  const [salida] = encontrar(
    [
      pago(1001),
      pago(1002, { date_approved: hace(5), payer: { id: 333, email: "" }, card: { cardholder: { name: "ANA PEREZ" } } }),
      pago(1003, { operation_type: "account_fund" }), // carga de saldo
      pago(1004, { collector_id: 999, payer: { id: 111 } }), // lo pagó la cuenta
      pago(1005, { date_approved: hace(120) }), // antes de activarla
      pago(1006, { status: "pending" }),
    ],
    [pago(1001), pago(1007, { date_approved: hace(30), additional_info: { items: [{ title: "Taladro" }, { title: "Mechas" }] }, description: "" })],
  );
  assert.equal(salida.json.ids, "1007,1001,1002");
  const [taladro, martin, ana] = salida.json.pagos;
  assert.deepEqual(taladro.items, ["Taladro", "Mechas"]);
  assert.equal(martin.cliente, "Martín Gómez");
  assert.equal(martin.neto, 23100.55);
  assert.equal(ana.cliente, "ANA PEREZ");
  assert.equal(ana.mail, "");
});

prueba("pagos encontrados: sin pagos termina", () => {
  assert.deepEqual(encontrar([]), []);
  assert.deepEqual(correr("pagos-encontrados.js", { entrada: items({}), nodos: nodosBusqueda }), []);
});

prueba("pagos encontrados: sin cuenta conocida (conexión simulada) no filtra por cobrador", () => {
  const salida = correr("pagos-encontrados.js", {
    entrada: items({ results: [pago(1, { collector_id: 5 })] }),
    nodos: { ...nodosBusqueda, "Datos de la configuración": items({ ...config, cuenta: "" }) },
  });
  assert.equal(salida[0].json.ids, "1");
});

prueba("hay nuevos: solo los que faltan registrar, hasta 20", () => {
  const pagos = Array.from({ length: 25 }, (_, i) => ({ id: String(i + 1) }));
  const nodos = { "Pagos encontrados": items({ pagos }) };
  const salida = correr("hay-nuevos.js", { entrada: items({ nuevas: pagos.slice(2).map((p) => p.id) }), nodos });
  assert.equal(salida[0].json.pagos.length, 20);
  assert.equal(salida[0].json.pagos[0].id, "3");
  assert.deepEqual(correr("hay-nuevos.js", { entrada: items({ nuevas: [] }), nodos }), []);
});

prueba("elegir la pestaña: la del link, la que se llama Ventas o la primera", () => {
  const hojas = { sheets: [{ properties: { sheetId: 0, title: "Stock" } }, { properties: { sheetId: 9, title: "Ventas 2026" } }] };
  const elegir = (gid) =>
    correr("elegir-pestania.js", { entrada: items(hojas), nodos: { "Datos de la configuración": items({ ...config, gid }) } })[0]
      .json.hoja;
  assert.equal(elegir(""), "'Ventas 2026'");
  assert.equal(elegir("0"), "'Stock'");
  // «Ventas» gana aunque «Cobros» esté antes (la planilla del Resumen diario tiene las dos).
  const conCobros = { sheets: [{ properties: { sheetId: 1, title: "Cobros" } }, ...hojas.sheets] };
  const pestania = correr("elegir-pestania.js", { entrada: items(conCobros), nodos: { "Datos de la configuración": items(config) } });
  assert.equal(pestania[0].json.hoja, "'Ventas 2026'");
});

const [{ json: encontrados }] = encontrar([pago(1001), pago(1002, { payer: { email: "" } })]);
const filaPara = (pagoSimulado, encabezados, opciones = {}) =>
  correr("armar-fila.js", {
    entrada: items(...[pagoSimulado].flat().map((p) => ({ pago: p, hoja: "'Ventas'", encabezados }))),
    nodos: { "Datos de la configuración": items({ ...config, ...opciones }) },
    porItem: true,
  });
const MODELO = ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago", "N° de operación"];
// La fecha y hora en Argentina, como queda en la planilla.
const enArgentina = (iso) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short" }).format(
    new Date(iso),
  );

prueba("armar la fila: con la planilla modelo y el comprobante", () => {
  const [{ json }] = filaPara(encontrados.pagos[0], MODELO);
  assert.deepEqual(json.cuerpo.values, [
    [enArgentina(hace(10)), "Martín Gómez", "Pedido online", 24300, "Mercado Pago · dinero en cuenta", "'1001"],
  ]);
  assert.equal(json.mandar, true);
  assert.equal(json.comprobante.para, "martin@ejemplo.com");
  assert.equal(json.comprobante.asunto, "Recibimos tu pago — Ferretería Norte");
  const dia = enArgentina(hace(10)).slice(0, 10).split("-").reverse().join("/");
  assert.equal(json.comprobante.texto, `Hola Martín Gómez: recibimos tu pago de $ 24.300 del ${dia} (operación 1001).\n\nFerretería Norte`);
});

prueba("armar la fila: planilla vacía agrega los títulos; otras columnas; nada de fórmulas", () => {
  const raro = { ...encontrados.pagos[0], cliente: "=HYPERLINK(\"x\")", tipo: "credit_card", cuotas: 3, referencia: "A-77", mail: "x@testuser.com" };
  const [primero, segundo] = filaPara([raro, raro], []);
  assert.deepEqual(primero.json.cuerpo.values[0], MODELO);
  assert.equal(primero.json.cuerpo.values[1][1], "'=HYPERLINK(\"x\")");
  assert.equal(primero.json.cuerpo.values[1][2], "Pedido online · pedido A-77");
  assert.equal(primero.json.cuerpo.values[1][4], "Mercado Pago · tarjeta de crédito en 3 cuotas");
  assert.equal(segundo.json.cuerpo.values.length, 1);
  // Los mails de las cuentas de prueba de Mercado Pago no reciben: no se manda.
  assert.equal(primero.json.mandar, false);
  assert.equal(primero.json.sinComprobante, "cuenta de prueba");

  const [{ json }] = filaPara(raro, ["Día", "Importe", "Neto", "Pedido", "Mail", "Observaciones"]);
  assert.deepEqual(json.cuerpo.values[0].slice(1), [24300, 23100.55, "A-77", "x@testuser.com", ""]);
});

prueba("armar la fila: sin texto de comprobante o sin mail no se manda", () => {
  assert.equal(filaPara(encontrados.pagos[0], MODELO, { texto: "  " })[0].json.sinComprobante, "apagado");
  const [{ json }] = filaPara(encontrados.pagos[1], MODELO);
  assert.equal(json.mandar, false);
  assert.equal(json.cliente, "Cliente de Mercado Pago");
});

prueba("armar el detalle y el aviso", () => {
  const [{ json: fila }] = filaPara(encontrados.pagos[0], MODELO);
  const detalle = (previo, salida = {}) =>
    correr("armar-detalle.js", { entrada: items(salida), nodos: { "Armar la fila": items(fila) }, previo, porItem: true })[0].json;
  assert.deepEqual(detalle("Mandar el comprobante", { id: "m1" }), {
    clave: "1001",
    resultado: "ok",
    detalle:
      "Venta de Martín Gómez por $ 24.300 registrada en tu planilla (Mercado Pago · dinero en cuenta, operación 1001). Comprobante enviado a martin@ejemplo.com.",
  });
  assert.equal(detalle("Mandar el comprobante", { error: { message: "x" } }).resultado, "error");
  assert.match(detalle("¿Mandar el comprobante?").detalle, /operación 1001\)\.$/);
  const [{ json: sinMail }] = filaPara(encontrados.pagos[1], MODELO);
  const detalleSinMail = correr("armar-detalle.js", {
    entrada: items({}),
    nodos: { "Armar la fila": items(sinMail) },
    previo: "¿Mandar el comprobante?",
    porItem: true,
  })[0].json.detalle;
  assert.match(detalleSinMail, /no nos pasó el mail del cliente/);

  const aviso = correr("armar-aviso.js", { entrada: items({}, {}) });
  assert.equal(aviso.length, 1);
  assert.equal(aviso[0].json.clave, "");
  assert.equal(aviso[0].json.resultado, "error");
});

// --- Tareas en la planilla de pendientes ---
const unItemPorPago = (pendientes, nodosPendientes = {}) =>
  correr("un-item-por-pago.js", {
    nodos: {
      "¿Hay pagos nuevos?": items({ pagos: encontrados.pagos }),
      "Elegir la pestaña": items({ hoja: "'Ventas'" }),
      "Leer los encabezados": items({ values: [MODELO] }),
      "Datos de la configuración": items({ ...config, pendientes }),
      ...nodosPendientes,
    },
  }).map((i) => i.json);

prueba("un item por pago: con dónde anotar la tarea, o sin tareas", () => {
  const sin = unItemPorPago("");
  assert.equal(sin.length, 2);
  assert.deepEqual([sin[0].encabezados, sin[0].pendientes, sin[0].pendientesFallo], [MODELO, null, false]);

  const con = unItemPorPago("PEND", {
    "Elegir la pestaña de pendientes": items({ hoja: "'Pendientes'" }),
    "Leer los títulos de pendientes": items({ values: [["Fecha", "Detalle", "Vence", "Estado"]] }),
  });
  assert.deepEqual(con[1].pendientes, { hoja: "'Pendientes'", encabezados: ["Fecha", "Detalle", "Vence", "Estado"] });
  assert.equal(con[1].pendientesFallo, false);

  // Si no se pudo leer (el link, la pestaña o el permiso), la venta se carga igual.
  const fallo = unItemPorPago("PEND", { "Leer los títulos de pendientes": items({ error: { message: "403" } }) });
  assert.deepEqual([fallo[0].pendientes, fallo[0].pendientesFallo], [null, true]);
  assert.equal(unItemPorPago("PEND")[0].pendientesFallo, true);
});

prueba("armar la fila: la tarea de preparar lo que pagó (con títulos solo la primera vez)", () => {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const salida = correr("armar-fila.js", {
    entrada: items(...encontrados.pagos.map((p) => ({ pago: p, hoja: "'Ventas'", encabezados: MODELO, pendientes: { hoja: "'Pendientes'", encabezados: [] } }))),
    nodos: { "Datos de la configuración": items(config) },
    porItem: true,
  });
  assert.deepEqual(salida[0].json.tarea, {
    hoja: "'Pendientes'",
    cuerpo: {
      values: [
        ["Fecha", "Detalle", "Vence", "Estado"],
        [hoy, "Preparar o entregar lo que pagó Martín Gómez: Pedido online ($ 24.300, operación 1001)", hoy, "Pendiente"],
      ],
    },
  });
  assert.equal(salida[1].json.tarea.cuerpo.values.length, 1);
  assert.equal(filaPara(encontrados.pagos[0], MODELO)[0].json.tarea, null);
});

prueba("armar el detalle: con la tarea anotada o si falló", () => {
  const [{ json: fila }] = filaPara(encontrados.pagos[0], MODELO);
  const detalle = (filaUsada, anotar) =>
    correr("armar-detalle.js", {
      entrada: items({ id: "m1" }),
      nodos: { "Armar la fila": items(filaUsada), ...(anotar ? { "Anotar la tarea": items(anotar) } : {}) },
      previo: "Mandar el comprobante",
      porItem: true,
    })[0].json;
  const anotada = detalle(fila, { spreadsheetId: "PEND" });
  assert.equal(anotada.resultado, "ok");
  assert.match(anotada.detalle, /Comprobante enviado a martin@ejemplo\.com\. Tarea anotada en tu planilla de pendientes\.$/);
  const fallo = detalle(fila, { error: { message: "403" } });
  assert.equal(fallo.resultado, "error");
  assert.equal(fallo.clave, "1001");
  assert.match(fallo.detalle, /No pudimos anotar la tarea/);
  assert.match(detalle({ ...fila, pendientesFallo: true }).detalle, /No pudimos anotar la tarea/);
});

terminar();
