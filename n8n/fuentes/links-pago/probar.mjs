// Prueba el código de los nodos Code con una planilla de cobros y respuestas de Mercado Pago simuladas.
//   node n8n/fuentes/links-pago/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  diasVence: 7,
  diasRecordatorio: 2,
  asunto: "Tu link de pago de {empresa}",
  texto: "Hola {cliente}:\n\nPagá {concepto} ({monto}) acá: {link}\nVence el {vence}.\n\n{empresa}",
  empresa: "Muebles Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const HOJA = "'Cobros'";
const TITULOS = ["Cliente", "Mail", "Concepto", "Monto", "Estado", "Link", "Referencia", "Creado el", "Vence", "Pagado el", "N° de operación", "Comentario"];
const celdas = (data) => Object.fromEntries(data.map((d) => [d.range, d.values[0][0]]));
const base = (cambios = {}) => ({ "Datos de la configuración": items({ ...config, ...cambios }), "Elegir la pestaña": items({ hoja: HOJA }) });
const planear = (filas, cambios = {}) =>
  correr("que-hacer.js", { nodos: { ...base(cambios), "Leer los cobros": items({ values: filas }) } })[0].json;

const PLANILLA = [
  TITULOS,
  ["Juan Pérez", "JUAN@ejemplo.com", "Seña mesa de roble", 60000, "Generar", "", "", "", "", "", "", "No creamos el link: falta el monto (o no es mayor que cero)."],
  ["Sin mail", "", "Lustre", "$ 8.500", "generar"],
  ["Sin monto", "a@ejemplo.com", "Mesa", "", "Generar"],
  ["Mail malo", "no-es-mail", "Mesa", 1000, "Generar"],
  ["Vence pasado", "b@ejemplo.com", "Mesa", 1000, "Generar", "", "", "", dia(-1)],
  ["Rosa", "rosa@ejemplo.com", "Silla", 15000, "Esperando pago", "https://mpago.la/rosa", "vzl-20261101-7-abcde", dia(-3), dia(4)],
  ["Sin ref", "c@ejemplo.com", "Silla", 15000, "Esperando pago", "https://mpago.la/x", ""],
  ["Ya pagó", "d@ejemplo.com", "Silla", 15000, "Pagado"],
];

prueba("qué hacer: los links para crear, los que esperan el pago y lo incompleto", () => {
  const plan = planear(PLANILLA);
  assert.deepEqual(plan.generar.map((g) => [g.fila, g.mail, g.monto, g.vence, g.limpiarComentario]), [
    [2, "juan@ejemplo.com", 60000, dia(7), true],
    [3, "", 8500, dia(7), false],
  ]);
  assert.match(plan.generar[0].ref, new RegExp(`^vzl-${hoy.replace(/-/g, "")}-2-[a-z0-9]{1,5}$`));
  assert.notEqual(plan.generar[0].ref, plan.generar[1].ref);
  assert.deepEqual(plan.esperando.map((e) => [e.fila, e.ref, e.creado, e.vence]), [[7, "vzl-20261101-7-abcde", dia(-3), dia(4)]]);
  const c = celdas(plan.cambios);
  for (const fila of [4, 5, 6, 8]) assert.equal(c[`${HOJA}!E${fila}`], "Revisar", `fila ${fila}`);
  assert.match(c[`${HOJA}!L4`], /falta el monto/);
  assert.match(c[`${HOJA}!L5`], /el mail no es válido/);
  assert.match(c[`${HOJA}!L6`], /ya pasó/);
  assert.match(c[`${HOJA}!L8`], /falta la «Referencia»/);
  assert.equal(plan.nuevas.length, 0);

  // Con lo mínimo, el resto de las columnas se agrega al final; sin «Monto», error claro.
  const minima = planear([["Concepto", "Monto", "Estado"], ["Mesa", 1000, "Generar"]]);
  assert.deepEqual(minima.nuevas.map((n) => n.values[0][0]), ["Cliente", "Mail", "Link", "Referencia", "Creado el", "Vence", "Pagado el", "N° de operación", "Comentario"]);
  assert.equal(minima.columnas.link, 5);
  assert.throws(() => planear([["Concepto", "Estado"]]), /vz: A la planilla de links de pago le falta «Monto»/);
});

prueba("pedidos a Mercado Pago: la preferencia con su referencia y su vencimiento", () => {
  const plan = planear(PLANILLA);
  const [juan, sinMail] = correr("pedidos-de-links.js", { nodos: { "Qué hacer": items(plan) } }).map((i) => i.json);
  assert.deepEqual(juan.cuerpo, {
    items: [{ id: juan.ref, title: "Seña mesa de roble", quantity: 1, unit_price: 60000, currency_id: "ARS" }],
    external_reference: juan.ref,
    payer: { email: "juan@ejemplo.com" },
    expires: true,
    expiration_date_to: `${dia(7)}T23:59:59.000-03:00`,
  });
  assert.equal(sinMail.cuerpo.payer, undefined);
  const busquedas = correr("pedidos-de-busqueda.js", { nodos: { "Qué hacer": items(plan) } }).map((i) => i.json);
  assert.deepEqual(busquedas, [{ fila: 7, ref: "vzl-20261101-7-abcde" }]);
});

const plan = planear(PLANILLA);
const pedidos = correr("pedidos-de-links.js", { nodos: { "Qué hacer": items(plan) } });
const crear = (respuestas) =>
  correr("links-creados.js", {
    nodos: { "Qué hacer": items(plan), "Crear el link": items(...respuestas), "Un pedido por link": pedidos },
  })[0].json;

prueba("links creados: pasan a «Esperando pago»; si Mercado Pago no lo crea, a «Revisar»", () => {
  const r = crear([{ id: "pref-1", init_point: "https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=pref-1" }, { error: { message: "invalid unit_price" } }]);
  const c = celdas(r.cambios);
  assert.equal(c[`${HOJA}!F2`], "https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=pref-1");
  assert.equal(c[`${HOJA}!G2`], pedidos[0].json.ref);
  assert.equal(c[`${HOJA}!H2`], hoy);
  assert.equal(c[`${HOJA}!I2`], dia(7));
  assert.equal(c[`${HOJA}!E2`], "Esperando pago");
  assert.equal(c[`${HOJA}!L2`], "");
  assert.equal(c[`${HOJA}!E3`], "Revisar");
  assert.match(c[`${HOJA}!L3`], /No pudimos crear el link en Mercado Pago: invalid unit_price\./);
  assert.equal(r.creados.length, 1);
  assert.deepEqual(r.fallidos, ["fila 3 (Sin mail)"]);
  // Sin crear nada (la rama del «no»): vacío.
  assert.deepEqual(correr("links-creados.js", { nodos: { "Qué hacer": items(plan) } })[0].json, { cambios: [], creados: [], fallidos: [] });
  // La cuenta desconectada se avisa como error (para que la web lo detecte).
  assert.throws(() => crear([{ error: { message: 'The credential "Mercado Pago · B" needs to be reconnected.' } }, {}]), /needs to be reconnected/);
});

const pago = (extra = {}) => ({ id: 184549317391, status: "approved", external_reference: "vzl-20261101-7-abcde", date_approved: "2026-11-07T15:30:00.000-04:00", ...extra });
const buscar = (respuesta, cambios = {}, esperando = {}) => {
  const p = { ...plan, esperando: plan.esperando.map((e) => ({ ...e, ...esperando })) };
  return correr("pagos-encontrados.js", {
    nodos: {
      ...base(cambios),
      "Qué hacer": items(p),
      "Buscar el pago": items(respuesta),
      "Un pedido por cobro": correr("pedidos-de-busqueda.js", { nodos: { "Qué hacer": items(p) } }),
    },
  })[0].json;
};

prueba("pagos encontrados: pagado, en proceso, vencido o recordatorio", () => {
  const pagado = buscar({ results: [pago({ status: "rejected", id: 1 }), pago()] });
  const c = celdas(pagado.cambios);
  assert.equal(c[`${HOJA}!E7`], "Pagado");
  assert.equal(c[`${HOJA}!J7`], "2026-11-07 16:30");
  assert.equal(c[`${HOJA}!K7`], "'184549317391");
  assert.deepEqual(pagado.pagados, ["fila 7 (Rosa, $ 15.000)"]);
  // Otra referencia no cuenta.
  assert.equal(buscar({ results: [pago({ external_reference: "otra" })] }).pagados.length, 0);
  // En proceso: ni se vence ni se recuerda.
  const enProceso = buscar({ results: [pago({ status: "in_process" })] }, {}, { vence: dia(-1) });
  assert.deepEqual([enProceso.cambios, enProceso.recordatorios, enProceso.vencidos], [[], [], []]);
  // Sin pago: vencido, o recordatorio a los 2 días (con 0, nunca).
  assert.equal(celdas(buscar({ results: [] }, {}, { vence: dia(-1) }).cambios)[`${HOJA}!E7`], "Vencido");
  const recordar = buscar({ results: [] });
  assert.deepEqual(recordar.recordatorios.map((r) => [r.ref, r.mail, r.link]), [["vzl-20261101-7-abcde", "rosa@ejemplo.com", "https://mpago.la/rosa"]]);
  assert.equal(buscar({ results: [] }, { diasRecordatorio: 0 }).recordatorios.length, 0);
  assert.equal(buscar({ results: [] }, {}, { creado: dia(-1) }).recordatorios.length, 0);
  // Si la búsqueda falla, se reintenta.
  assert.equal(buscar({ error: { message: "timeout" } }).sinRevisar, 1);
  assert.throws(() => buscar({ error: { message: 'The credential "Mercado Pago · B" needs to be reconnected.' } }), /reconnected/);
});

const escribir = ({ creados = [], recordatorios = [], planilla = null, cambios = {} } = {}) =>
  correr("a-quienes-escribirles.js", {
    nodos: {
      ...base(cambios),
      "Qué hacer": items(plan),
      "Links creados": items({ cambios: [], creados, fallidos: [] }),
      "Pagos encontrados": items({ cambios: [], pagados: [], vencidos: [], recordatorios, sinRevisar: 0 }),
      ...(planilla ? { "Anotar en la planilla": items(planilla) } : {}),
    },
  })[0].json;

prueba("a quiénes escribirles: el link, el recordatorio y nada si la planilla falló", () => {
  const creados = crear([{ init_point: "https://mp.com/juan" }, { init_point: "https://mp.com/sinmail" }]).creados;
  const r = escribir({ creados, recordatorios: buscar({ results: [] }).recordatorios, planilla: { spreadsheetId: "P1" } });
  assert.deepEqual(r.candidatos.map((m) => [m.para, m.clave.split("-")[0]]), [
    ["juan@ejemplo.com", "link"],
    ["rosa@ejemplo.com", "link"],
    ["rosa@ejemplo.com", "link_rec"],
  ]);
  const [juan, rosa, recordatorio] = r.candidatos;
  assert.equal(juan.asunto, "Tu link de pago de Muebles Sur");
  assert.equal(juan.texto, `Hola Juan:\n\nPagá Seña mesa de roble ($ 60.000) acá: https://mp.com/juan\nVence el ${dia(7).split("-").reverse().join("/")}.\n\nMuebles Sur`);
  assert.equal(rosa.clave, "link-vzl_20261101_7_abcde");
  assert.equal(recordatorio.asunto, "Recordatorio: tu link de pago de Muebles Sur");
  assert.match(recordatorio.texto, /pendiente el pago de Silla \(\$ 15\.000\), que vence el \d\d\/\d\d\/\d{4}\. Podés pagarlo con Mercado Pago desde acá:\nhttps:\/\/mpago\.la\/rosa/);
  assert.equal(r.ids, r.candidatos.map((m) => m.clave).join(","));
  // Sin {link} en el mensaje, va al final.
  const sinLink = escribir({ creados, cambios: { texto: "Hola {cliente}, te mandamos el link." } }).candidatos[0];
  assert.match(sinLink.texto, /Pagá desde acá: https:\/\/mp\.com\/juan$/);
  // Si la planilla falló, ningún mail.
  assert.deepEqual(escribir({ creados, planilla: { error: { message: "403" } } }), { candidatos: [], ids: "" });
});

prueba("mails: solo los nuevos, y el resultado de cada uno", () => {
  const candidatos = [{ clave: "link-a", nombre: "Juan" }, { clave: "link-b", nombre: "Rosa" }];
  const nodos = { "A quiénes escribirles": items({ candidatos }) };
  const mails = correr("un-mail-por-cliente.js", { entrada: items({ nuevas: ["link-b"] }), nodos }).map((i) => i.json);
  assert.deepEqual(mails, [{ clave: "link-b", nombre: "Rosa" }]);
  assert.deepEqual(correr("un-mail-por-cliente.js", { entrada: items({ nuevas: [] }), nodos })[0].json, { nada: true });
  const resultado = correr("resultado-envios.js", {
    nodos: { "Mandar los mails": items({ id: "m1" }, { error: { message: "x" } }), "Un mail por cliente": items(...candidatos) },
  })[0].json;
  assert.deepEqual([resultado.enviados.length, resultado.fallidos.length, resultado.claves], [1, 1, "link-a"]);
  assert.deepEqual(correr("resultado-envios.js", {})[0].json, { enviados: [], fallidos: [], claves: "" });
});

prueba("armar el detalle: lo que pasó, y solo si pasó algo", () => {
  const detalle = ({ creados = [], fallidos = [], pagados = [], vencidos = [], enviados = [], planilla = null, aMano = false, p = plan }) =>
    correr("armar-detalle.js", {
      nodos: {
        "Qué hacer": items(p),
        "Links creados": items({ cambios: [], creados, fallidos }),
        "Pagos encontrados": items({ cambios: [], pagados, vencidos, recordatorios: [], sinRevisar: 0 }),
        "Resultado de los envíos": items({ enviados, fallidos: [], claves: enviados.map((m) => m.clave).join(",") }),
        ...(planilla ? { "Anotar en la planilla": items(planilla) } : {}),
        ...(aMano ? { "Ejecutar ahora": items({}) } : {}),
      },
    })[0].json;
  const d = detalle({
    creados: [{ fila: 2, cliente: "Juan Pérez", monto: 60000 }],
    pagados: ["fila 7 (Rosa, $ 15.000)"],
    enviados: [{ clave: "link-x", nombre: "Juan Pérez" }, { clave: "link_rec-y", nombre: "Rosa" }],
  });
  assert.match(d.detalle, /^Creamos 1 link de pago: fila 2 \(Juan Pérez, \$ 60\.000\)\. Se pagó fila 7 \(Rosa, \$ 15\.000\)\. Les mandamos el link a Juan Pérez\. Les recordamos el pago a Rosa\. Para revisar: fila 4/);
  assert.equal(d.claves, "link-x,link_rec-y");
  assert.equal(d.registrar, true);
  const vacio = { ...plan, aRevisar: [], pendientes: 0 };
  assert.equal(detalle({ p: vacio }).registrar, false);
  assert.equal(detalle({ p: vacio, aMano: true }).detalle, "No había links para crear ni pagos nuevos.");
  const falla = detalle({ p: vacio, creados: [{ fila: 2, monto: 1 }], planilla: { error: { message: "403" } } });
  assert.equal(falla.resultado, "error");
  assert.match(falla.detalle, /No pudimos anotarlo en la planilla \(403\), así que no mandamos ningún mail\. En la próxima vuelta creamos los links de nuevo\./);
});

terminar();
