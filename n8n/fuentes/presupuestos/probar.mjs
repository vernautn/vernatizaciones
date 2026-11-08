// Prueba el código de los nodos Code con una planilla de presupuestos simulada.
//   node n8n/fuentes/presupuestos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { leerCodigo } from "../codigo.mjs";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const correr = corredor(aqui);
const config = {
  planilla: "P1",
  gid: "",
  precios: "",
  preciosGid: "",
  diasValidez: 15,
  diasRecordatorio: 3,
  armarConIA: "",
  destinatarios: "dueno@ejemplo.com",
  asunto: "Presupuesto N° {numero} de {empresa}",
  texto: "Hola {cliente}:\n\nTe mandamos el presupuesto:\n{detalle}\n\nTotal: {total} (válido hasta el {vence}).\nMiralo y respondé acá: {link}\n\n{empresa}",
  empresa: "Muebles Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const HOJA = "'Presupuestos'";
const TITULOS = ["N°", "Fecha", "Cliente", "Mail", "Detalle", "Total", "Estado", "Enviado el", "Vence", "Respondido el", "Comentario"];
const PRECIOS = grilla({ Precios: [["Producto", "Precio"], ["Silla de roble", 15000], ["Mesa de roble", 120000], ["Lustre", "$ 8.500"]] });

const nodosBase = (cambios = {}, precios = null) => ({
  "Datos de la configuración": items({ ...config, ...cambios }),
  "Elegir la pestaña": items({ hoja: HOJA }),
  ...(precios ? { "Leer la lista de precios": items(precios) } : {}),
});
const planear = (filas, cambios = {}, precios = null) =>
  correr("que-hacer.js", {
    nodos: { ...nodosBase(cambios, precios), "Leer los presupuestos": items({ values: filas }) },
  })[0].json;
const celdas = (data) => Object.fromEntries(data.map((d) => [d.range, d.values[0][0]]));

// Las ayudas, sueltas.
const ayudas = new Function(
  `${leerCodigo(aqui, "../ayudas/planillas.js")}\n${leerCodigo(aqui, "../ayudas/grilla.js")}\n${leerCodigo(aqui, "../ayudas/celdas.js")}\n${leerCodigo(aqui, "../ayudas/presupuestos.js")}
  return { letra, leerDetalle, lineasDe, precioDe, seguro };`,
)();

prueba("ayudas: columnas, líneas del detalle y textos sin fórmulas", () => {
  assert.deepEqual([0, 25, 26, 27, 51, 52].map(ayudas.letra), ["A", "Z", "AA", "AB", "AZ", "BA"]);
  const precios = [
    { producto: "Silla de roble", clave: "silla de roble", precio: 15000 },
    { producto: "Mesa de roble", clave: "mesa de roble", precio: 120000 },
  ];
  const lineas = ayudas.leerDetalle("4 x Silla de roble\nmesa de roble x 1; Flete\n- 2 sillas", precios);
  assert.deepEqual(lineas.map((l) => [l.cantidad, l.producto, l.subtotal]), [
    [4, "Silla de roble", 60000],
    [1, "Mesa de roble", 120000],
    [1, "Flete", null],
    [2, "sillas", null],
  ]);
  // Los precios por línea se muestran solo si suman el total.
  assert.equal(ayudas.lineasDe("4 x Silla de roble", 60000, precios).items[0].subtotal, 60000);
  assert.equal(ayudas.lineasDe("4 x Silla de roble", 50000, precios).items[0].subtotal, null);
  assert.equal(ayudas.lineasDe("Pack 2x1", null, precios).items[0].cantidad, 1);
  // Parecidos: abreviado o con una o dos palabras de más, sí; una frase entera, no
  // (pasó en la prueba con Google: «…y una mano de lustre» se tomaba como «Lustre»).
  const conLustre = [...precios, { producto: "Lustre", clave: "lustre", precio: 8500 }];
  assert.equal(ayudas.precioDe("Mesa", conLustre)?.producto, "Mesa de roble");
  assert.equal(ayudas.precioDe("Silla de roble natural", conLustre)?.producto, "Silla de roble");
  assert.equal(ayudas.precioDe("roble", conLustre), null); // dos parecidos: no se adivina
  assert.equal(ayudas.precioDe("Necesito 4 sillas y una mesa para el comedor, y que les den una mano de lustre", conLustre), null);
  assert.equal(ayudas.precioDe("de", conLustre), null);
  assert.equal(ayudas.seguro("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(ayudas.seguro("2 x Silla"), "2 x Silla");
});

prueba("qué hacer: manda los completos, numera y calcula con la lista", () => {
  const plan = planear(
    [
      TITULOS,
      ["7", dia(-20), "Ana López", "ana@ejemplo.com", "4 x Silla", 50000, "Aceptado", dia(-20), dia(-5), dia(-18), ""],
      ["", "", "Juan Pérez", "JUAN@ejemplo.com", "4 x Silla de roble\n1 x Mesa de roble", "", "Enviar", "", "", "", "No lo mandamos: falta el total."],
      ["", dia(-1), "Rosa", "rosa@ejemplo.com", "Mesa de roble", 100000, "enviar", "", dia(10), "", ""],
    ],
    {},
    PRECIOS,
  );
  assert.equal(plan.envios.length, 2);
  const [juan, rosa] = plan.envios;
  assert.equal(juan.numero, "8");
  assert.equal(juan.mail, "juan@ejemplo.com");
  assert.equal(juan.total, 180000);
  assert.deepEqual(juan.anotar, { numero: "8", fecha: hoy, total: 180000, vence: dia(15) });
  assert.equal(juan.limpiarComentario, true);
  assert.equal(juan.items[0].subtotal, 60000);
  // Rosa tiene su total (con descuento): manda el total, sin precios por línea.
  assert.equal(rosa.numero, "9");
  assert.equal(rosa.total, 100000);
  assert.equal(rosa.items[0].subtotal, null);
  assert.deepEqual(rosa.anotar, { numero: "9", fecha: null, total: null, vence: null });
  assert.equal(rosa.vence, dia(10));
  assert.match(juan.clave, /^presu-8-[0-9a-f]{8}$/);
  assert.equal(plan.ids, `${juan.clave},${rosa.clave}`);
  assert.deepEqual(plan.links, [{ numero: "8", mail: "juan@ejemplo.com" }, { numero: "9", mail: "rosa@ejemplo.com" }]);
  // La misma planilla da la misma clave (no se manda dos veces); cambiar el detalle, otra.
  const otra = planear([TITULOS, ["", "", "Juan", "juan@ejemplo.com", "4 x Silla de roble\n1 x Mesa de roble", 180000, "Enviar"]], {}, PRECIOS);
  assert.equal(otra.envios[0].clave.split("-")[2], juan.clave.split("-")[2]);
  assert.equal(otra.envios[0].numero, "1");
});

prueba("qué hacer: lo incompleto queda en «Revisar» con el motivo", () => {
  const plan = planear(
    [
      TITULOS,
      ["", "", "Sin mail", "", "Mesa", 1000, "Enviar"],
      ["", "", "Sin detalle", "a@ejemplo.com", "", 1000, "Enviar"],
      ["12/A", "", "N° raro", "b@ejemplo.com", "Mesa", 1000, "Enviar"],
      ["5", "", "Repetido", "c@ejemplo.com", "Mesa", 1000, "Enviar"],
      ["5", "", "Repetido 2", "d@ejemplo.com", "Mesa", 1000, "Aceptado"],
      ["", "", "Sin total", "e@ejemplo.com", "2 x Silla de roble\nFlete", "", "Enviar"],
      ["", "", "Vencido", "f@ejemplo.com", "Mesa", 1000, "Enviar", "", dia(-1)],
    ],
    {},
    PRECIOS,
  );
  assert.equal(plan.envios.length, 0);
  const c = celdas(plan.cambios);
  for (const fila of [2, 3, 4, 5, 7, 8]) assert.equal(c[`${HOJA}!G${fila}`], "Revisar", `fila ${fila}`);
  assert.match(c[`${HOJA}!K2`], /falta el mail/);
  assert.match(c[`${HOJA}!K3`], /falta el detalle/);
  assert.match(c[`${HOJA}!K4`], /solo puede tener letras/);
  assert.match(c[`${HOJA}!K5`], /otro presupuesto con el N° 5/);
  assert.match(c[`${HOJA}!K7`], /no encontramos en la lista el precio de Flete/);
  assert.match(c[`${HOJA}!K8`], /ya pasó/);
  assert.equal(plan.aRevisar.length, 6);
});

prueba("qué hacer: «Armar» con la lista, con la IA o sin ninguna", () => {
  const filas = [
    TITULOS,
    ["", "", "Ana", "ana@ejemplo.com", "2 x Silla de roble\nLustre", "", "Armar"],
    ["", "", "Juan", "juan@ejemplo.com", "Quiero una mesa grande y 6 sillas haciendo juego", "", "Armar"],
  ];
  const conLista = planear(filas, {}, PRECIOS);
  const c = celdas(conLista.cambios);
  assert.equal(c[`${HOJA}!F2`], 38500);
  assert.equal(c[`${HOJA}!G2`], "Revisar");
  assert.match(c[`${HOJA}!K2`], /Lo calculamos con tu lista/);
  assert.match(c[`${HOJA}!K3`], /No encontramos en la lista el precio de/);
  assert.equal(conLista.borradores.length, 0);

  const conIA = planear(filas, { armarConIA: "si" }, PRECIOS);
  assert.deepEqual(conIA.borradores.map((b) => [b.fila, b.cliente]), [[3, "Juan"]]);
  assert.equal(conIA.precios.length, 3);

  const sinNada = planear(filas);
  assert.match(celdas(sinNada.cambios)[`${HOJA}!K2`], /hace falta la lista de precios/);
});

prueba("qué hacer: vence, recuerda una vez y agrega las columnas que faltan", () => {
  const plan = planear([
    TITULOS,
    ["3", dia(-20), "Vencido", "a@ejemplo.com", "Mesa", 1000, "Enviado", dia(-20), dia(-1)],
    ["4", dia(-3), "Recordar", "b@ejemplo.com", "Mesa", 2000, "Enviado", dia(-3), dia(12)],
    ["5", dia(-1), "Todavía no", "c@ejemplo.com", "Mesa", 3000, "Enviado", dia(-1), dia(14)],
  ]);
  assert.deepEqual(plan.vencidos, ["N° 3 (Vencido)"]);
  assert.equal(celdas(plan.cambios)[`${HOJA}!G2`], "Vencido");
  assert.deepEqual(plan.recordatorios.map((r) => [r.numero, r.clave]), [["4", `presu_rec-4-${dia(-3).replace(/-/g, "_")}`]]);
  assert.equal(planear([TITULOS, ["4", dia(-3), "x", "b@ejemplo.com", "Mesa", 2000, "Enviado", dia(-3), dia(12)]], { diasRecordatorio: 0 }).recordatorios.length, 0);

  // Una planilla con lo mínimo: las demás columnas se agregan al final.
  const minima = planear([["Cliente", "Mail", "Detalle", "Estado"], ["Ana", "ana@ejemplo.com", "Mesa", "Enviar"]]);
  assert.deepEqual(minima.nuevas.map((n) => [n.range, n.values[0][0]]), [
    [`${HOJA}!E1`, "N°"], [`${HOJA}!F1`, "Fecha"], [`${HOJA}!G1`, "Total"], [`${HOJA}!H1`, "Enviado el"],
    [`${HOJA}!I1`, "Vence"], [`${HOJA}!J1`, "Respondido el"], [`${HOJA}!K1`, "Comentario"],
  ]);
  assert.match(celdas(minima.cambios)[`${HOJA}!K2`], /falta el total/);
  assert.throws(() => planear([["Cliente", "Mail"], ["Ana", "a@ejemplo.com"]]), /vz: .*«Estado» y «Detalle»/);
});

const planBase = () =>
  planear(
    [
      TITULOS,
      ["", "", "Juan Pérez", "juan@ejemplo.com", "4 x Silla de roble", "", "Enviar"],
      ["4", dia(-3), "Rosa", "rosa@ejemplo.com", "Mesa", 2000, "Enviado", dia(-3), dia(12)],
    ],
    {},
    PRECIOS,
  );
const mails = (plan, nuevas, cambios = {}) =>
  correr("un-mail-por-presupuesto.js", {
    nodos: {
      ...nodosBase(cambios),
      "Qué hacer": items(plan),
      "Filtrar los ya enviados": items({ nuevas }),
      "Pedir los links": items({ links: { 5: "http://localhost:3000/presupuesto/t1", 4: "http://localhost:3000/presupuesto/t4" } }),
    },
  }).map((i) => i.json);

prueba("un mail por presupuesto: con su link, y el recordatorio", () => {
  const plan = planBase();
  const [envio, recordatorio] = mails(plan, plan.ids.split(","));
  assert.equal(envio.para, "juan@ejemplo.com");
  assert.equal(envio.asunto, "Presupuesto N° 5 de Muebles Sur");
  assert.match(envio.texto, /^Hola Juan:/);
  assert.match(envio.texto, /4 x Silla de roble — \$ 60\.000/);
  assert.match(envio.texto, /Total: \$ 60\.000 \(válido hasta el \d\d\/\d\d\/\d{4}\)/);
  assert.match(envio.texto, /respondé acá: http:\/\/localhost:3000\/presupuesto\/t1/);
  assert.equal(recordatorio.tipo, "recordatorio");
  assert.equal(recordatorio.asunto, "Recordatorio: presupuesto N° 4 de Muebles Sur");
  assert.match(recordatorio.texto, /por \$ 2\.000 \(válido hasta el/);
  assert.match(recordatorio.texto, /presupuesto\/t4/);
  // Si el mensaje no tiene {link}, va al final.
  const [sinLink] = mails(plan, [plan.envios[0].clave], { texto: "Hola {cliente}, va tu presupuesto." });
  assert.match(sinLink.texto, /Miralo y respondé acá: http:\/\/localhost:3000\/presupuesto\/t1$/);
  // Los ya mandados no salen de nuevo.
  assert.deepEqual(mails(plan, []), [{ nada: true }]);
  assert.throws(() => mails({ ...plan, envios: [{ ...plan.envios[0], numero: "99" }] }, [plan.envios[0].clave]), /link/);
});

const resultado = (plan, nuevas, salidas, mailsMandados) =>
  correr("resultado-envios.js", {
    entrada: salidas ? items(...salidas) : items({ nada: true }),
    nodos: {
      "Qué hacer": items(plan),
      "Filtrar los ya enviados": items({ nuevas }),
      ...(salidas ? { "Mandar los presupuestos": items(...salidas), "Un mail por presupuesto": items(...mailsMandados) } : {}),
    },
  })[0].json;

prueba("resultado de los envíos: anota los que salieron y repara los ya mandados", () => {
  const plan = planBase();
  const lista = mails(plan, plan.ids.split(","));
  const r = resultado(plan, plan.ids.split(","), [{ id: "m1" }, { id: "m2" }], lista);
  const c = celdas(r.cambios);
  assert.equal(c[`${HOJA}!G2`], "Enviado");
  assert.equal(c[`${HOJA}!H2`], hoy);
  assert.equal(c[`${HOJA}!A2`], "5");
  assert.equal(c[`${HOJA}!B2`], hoy);
  assert.equal(c[`${HOJA}!F2`], 60000);
  assert.equal(c[`${HOJA}!I2`], dia(15));
  assert.deepEqual(r.enviados, ["N° 5 (Juan Pérez, $ 60.000)"]);
  assert.deepEqual(r.recordados, ["N° 4 (Rosa)"]);
  assert.equal(r.claves, plan.ids);

  // Si falló el mail, sigue en «Enviar» (se reintenta) y la clave no se marca.
  const fallo = resultado(plan, plan.ids.split(","), [{ error: { message: "Quota" } }, { id: "m2" }], lista);
  assert.equal(celdas(fallo.cambios)[`${HOJA}!G2`], undefined);
  assert.deepEqual(fallo.fallidos, ["N° 5 (juan@ejemplo.com)"]);
  assert.equal(fallo.claves, plan.recordatorios[0].clave);

  // Ya había salido en otra vuelta (la planilla había fallado): solo se anota.
  const reparado = resultado(plan, [], null);
  assert.equal(celdas(reparado.cambios)[`${HOJA}!G2`], "Enviado");
  assert.deepEqual(reparado.reparados, ["N° 5 (Juan Pérez, $ 60.000)"]);
  assert.equal(reparado.claves, "");
});

const respuestaIA = (json) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] }, finishReason: "STOP" }] });
prueba("borradores con IA: líneas de la lista, total del código y nada de fórmulas", () => {
  const filas = [
    TITULOS,
    ["", "", "Juan", "juan@ejemplo.com", "Quiero una mesa grande y 6 sillas haciendo juego", "", "Armar"],
    ["", "", "Ana", "ana@ejemplo.com", "=IMPORTXML(algo)", "", "Armar"],
  ];
  const plan = planear(filas, { armarConIA: "si" }, PRECIOS);
  const pedidos = correr("pedir-borradores.js", { nodos: { ...nodosBase({ armarConIA: "si" }), "Qué hacer": items(plan) } });
  assert.equal(pedidos.length, 2);
  assert.match(pedidos[0].json.pedidoIA.system_instruction.parts[0].text, /- Silla de roble/);
  assert.match(pedidos[0].json.pedidoIA.contents[0].parts[0].text, /Cliente: Juan\nPedido:\nQuiero una mesa/);

  const r = { cambios: [], enviados: [], reenviados: [], reparados: [], recordados: [], fallidos: [], claves: "" };
  const juntar = (salidas) =>
    correr("juntar-cambios.js", {
      entrada: items(...salidas),
      nodos: {
        "Qué hacer": items(plan),
        "Resultado de los envíos": items(r),
        "Armar el borrador con IA": items(...salidas),
        "Pedir los borradores": pedidos,
      },
    })[0].json;
  const j = juntar([
    respuestaIA({ lineas: [{ cantidad: 1, producto: "mesa de roble" }, { cantidad: 6, producto: "Silla de roble" }], faltan: [], nota: "No dice la medida." }),
    respuestaIA({ lineas: [{ cantidad: 1, producto: "=HYPERLINK(\"x\")" }], faltan: ["=1+1"] }),
  ]);
  const c = celdas(j.cuerpo.data);
  assert.equal(c[`${HOJA}!E2`], "1 x Mesa de roble\n6 x Silla de roble");
  assert.equal(c[`${HOJA}!F2`], 210000);
  assert.equal(c[`${HOJA}!G2`], "Revisar");
  assert.match(c[`${HOJA}!K2`], /^Borrador de la IA: revisalo y poné «Enviar»\. Nota: No dice la medida\. Pedido original: Quiero una mesa/);
  assert.equal(c[`${HOJA}!E3`], "1 x =HYPERLINK(\"x\")");
  assert.equal(c[`${HOJA}!F3`], undefined);
  assert.match(c[`${HOJA}!K3`], /Falta el precio de =HYPERLINK\("x"\) y =1\+1/);
  assert.equal(j.borradoresIA.length, 2);

  // Si la IA falla, queda en «Revisar» con el motivo.
  const mal = juntar([{ error: { message: "503" } }, respuestaIA({ lineas: [] })]);
  assert.match(celdas(mal.cuerpo.data)[`${HOJA}!K2`], /La IA no pudo armarlo/);
  assert.equal(mal.borradoresFallidos.length, 2);
  assert.equal(mal.hayQueAnotar, true);
});

const buscar = (filas, pedido, cambios = {}) =>
  correr("buscar-presupuesto.js", {
    nodos: {
      ...nodosBase(cambios, PRECIOS),
      "Qué pide la web": items({ aMano: true, numero: "", respuesta: "", comentario: "", ...pedido }),
      "Leer los presupuestos": items({ values: filas }),
    },
  })[0].json;
const PLANILLA_WEB = [
  TITULOS,
  ["4", dia(-3), "Rosa Díaz", "rosa@ejemplo.com", "2 x Silla de roble", 30000, "Enviado", dia(-3), dia(12)],
  ["5", dia(-30), "Juan", "juan@ejemplo.com", "Mesa", 1000, "Enviado", dia(-30), dia(-15)],
  ["6", dia(-3), "Ana", "ana@ejemplo.com", "Mesa", 1000, "Aceptado", dia(-3), dia(12), dia(-1)],
];

prueba("buscar el presupuesto: lo que ve el cliente", () => {
  const { respuesta } = buscar(PLANILLA_WEB, { accion: "ver", numero: "4" });
  assert.equal(respuesta.ok, true);
  assert.deepEqual(respuesta.presupuesto, {
    numero: "4",
    fecha: dia(-3),
    cliente: "Rosa Díaz",
    mail: "rosa@ejemplo.com",
    items: [{ cantidad: 2, producto: "Silla de roble", precio: 15000, subtotal: 30000 }],
    total: 30000,
    vence: dia(12),
    estado: "pendiente",
    respondido: "",
    empresa: "Muebles Sur",
  });
  assert.equal(buscar(PLANILLA_WEB, { accion: "ver", numero: "5" }).respuesta.presupuesto.estado, "vencido");
  assert.equal(buscar(PLANILLA_WEB, { accion: "ver", numero: "6" }).respuesta.presupuesto.estado, "aceptado");
  assert.deepEqual(buscar(PLANILLA_WEB, { accion: "ver", numero: "99" }).respuesta, { ok: false, motivo: "no-existe" });
});

prueba("buscar el presupuesto: aceptar o rechazar solo si sigue pendiente", () => {
  const r = buscar(PLANILLA_WEB, { accion: "responder", numero: "4", respuesta: "aceptar", comentario: "=1+1 ¿lo traen el sábado?" });
  assert.equal(r.anotar, true);
  const c = celdas(r.cuerpo.data);
  assert.equal(c[`${HOJA}!G2`], "Aceptado");
  assert.match(c[`${HOJA}!J2`], new RegExp(`^${hoy} \\d\\d:\\d\\d$`));
  assert.equal(c[`${HOJA}!K2`], "Del cliente: =1+1 ¿lo traen el sábado?");
  assert.deepEqual(r.respuesta, { ok: true, estado: "aceptado" });
  assert.equal(r.aviso.asunto, "Rosa Díaz aceptó el presupuesto N° 4");
  assert.match(r.aviso.texto, /por \$ 30\.000\./);
  assert.match(r.aviso.texto, /docs\.google\.com\/spreadsheets\/d\/P1/);
  assert.equal(r.aviso.responderA, "rosa@ejemplo.com");

  const rechazo = buscar(PLANILLA_WEB, { accion: "responder", numero: "4", respuesta: "rechazar" });
  assert.equal(celdas(rechazo.cuerpo.data)[`${HOJA}!G2`], "Rechazado");
  assert.equal(celdas(rechazo.cuerpo.data)[`${HOJA}!K2`], undefined);
  assert.equal(buscar(PLANILLA_WEB, { accion: "responder", numero: "5", respuesta: "aceptar" }).respuesta.motivo, "vencido");
  assert.equal(buscar(PLANILLA_WEB, { accion: "responder", numero: "6", respuesta: "rechazar" }).respuesta.motivo, "aceptado");
  assert.equal(buscar(PLANILLA_WEB, { accion: "responder", numero: "4" }).respuesta.motivo, "invalido");
});

prueba("qué pide la web: solo lo que entiende", () => {
  const pide = (body) => correr("que-pide-la-web.js", { nodos: { "Ejecutar ahora": items({ body }) } })[0].json;
  assert.deepEqual(pide({ accion: "responder", numero: "12", respuesta: "aceptar", comentario: "  dale\n gracias " }), {
    accion: "responder", aMano: true, numero: "12", respuesta: "aceptar", comentario: "dale gracias",
  });
  assert.deepEqual(pide({ accion: "borrar", numero: "../x", respuesta: "si" }), {
    accion: "", aMano: true, numero: "", respuesta: "", comentario: "",
  });
  assert.deepEqual(correr("que-pide-la-web.js", {})[0].json, { accion: "", aMano: false });
});

prueba("armar el detalle: cuenta lo que pasó y solo se anota si pasó algo", () => {
  const plan = planBase();
  const detalle = (r, j = { borradoresIA: [], borradoresFallidos: [] }, aMano = false, planilla = null) =>
    correr("armar-detalle.js", {
      nodos: {
        "Qué hacer": items(plan),
        "Resultado de los envíos": items(r),
        "Juntar los cambios": items(j),
        "Qué pide la web": items({ aMano }),
        ...(planilla ? { "Anotar en la planilla": items(planilla) } : {}),
      },
    })[0].json;
  const vacio = { cambios: [], enviados: [], reenviados: [], reparados: [], recordados: [], fallidos: [], claves: "" };
  const d = detalle({ ...vacio, enviados: ["N° 5 (Juan Pérez, $ 60.000)"], recordados: ["N° 4 (Rosa)"], claves: "a,b" });
  assert.equal(d.detalle, "Mandamos 1 presupuesto: N° 5 (Juan Pérez, $ 60.000). Les recordamos el presupuesto a N° 4 (Rosa).");
  assert.equal(d.registrar, true);
  assert.equal(d.claves, "a,b");
  const nada = detalle(vacio, undefined, false);
  assert.equal(nada.registrar, false);
  assert.equal(detalle(vacio, undefined, true).detalle, "No había presupuestos para mandar, recordar ni vencer.");
  const falla = detalle({ ...vacio, enviados: ["N° 1"] }, undefined, false, { error: { message: "403" } });
  assert.equal(falla.resultado, "error");
  assert.match(falla.detalle, /No pudimos anotarlo en la planilla \(403\)\. Los mails ya salieron/);
});

terminar();
