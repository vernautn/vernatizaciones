// Prueba el código de los nodos Code con una planilla de campañas y una lista de clientes simuladas.
//   node n8n/fuentes/campanias/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "C1",
  gid: "",
  clientes: "L1",
  clientesGid: "",
  porVuelta: 2,
  porDia: 300,
  emailPrueba: "yo@empresa.com",
  infoNegocio: "Mueblería en Bahía Blanca.",
  empresa: "Muebles Sur",
};
const HOJA = "'Campañas'";
const celdas = (data) => Object.fromEntries(data.map((d) => [d.range, d.values[0][0]]));
const TITULOS = ["N°", "Campaña", "Para", "Asunto", "Mensaje", "Estado", "Enviados", "Enviados hoy", "Último envío", "Comentario"];
const LISTA = [
  ["Nombre", "Mail", "Tipo", "Segmento"],
  ["Ana López", "ana@ej.com", "Cliente", "VIP"],
  ["Juan Paz", "JUAN@ej.com", "Cliente", "Frecuente"],
  ["Rosa", "rosa@ej.com", "Cliente", "Nuevo"],
  ["Leo", "leo@ej.com", "Prospecto", "Prospecto"],
  ["Sin mail", "", "Cliente", "VIP"],
  ["Ana repetida", "ana@ej.com", "Cliente", "VIP"],
];
const planear = (campanias, { lista = LISTA, cambios = {} } = {}) => {
  const conf = { ...config, ...cambios };
  const pedidos = correr("planillas-a-leer.js", { entrada: items(conf) });
  const planillas = { campanias: grilla({ Campañas: campanias }), clientes: grilla({ Clientes: lista }) };
  return correr("que-hacer.js", {
    nodos: {
      "Datos de la configuración": items(conf),
      "Planillas a leer": pedidos,
      "Leer las planillas": items(...pedidos.map((p) => planillas[p.json.papel])),
    },
  })[0].json;
};
const PLANILLA = [
  TITULOS,
  ["1", "Semana del niño", "VIP, Frecuente", "Un regalo para vos, {nombre}", "Hola {nombre}:\n\n20% en juguetes de madera.\n\n{empresa}", "Enviar", "", "", "", ""],
  ["", "Liquidación", "Todos", "Liquidación", "Hola {nombre}: todo al 30%.", "Enviar", "", "", "", ""],
  ["", "Día de la madre", "Clientes", "", "", "Armar", "", "", "", ""],
  ["", "Novedades", "Prospectos", "Novedades", "Hola {nombre}: llegó lo nuevo.", "Probar", "", "", "", ""],
  ["", "Sin texto", "VIP", "", "", "Enviar", "", "", "", ""],
  ["", "Para raro", "Mayoristas", "Hola", "Hola", "Probar", "", "", "", ""],
  ["", "Vieja", "Todos", "x", "x", "Archivada", "", "", "", ""],
];

prueba("qué hacer: N° y estados, una campaña a la vez, pruebas, borradores y errores claros", () => {
  const plan = planear(PLANILLA);
  assert.equal(plan.hoja, HOJA);
  // La primera en «Enviar» sale; la otra queda en cola.
  assert.equal(plan.envio.quien, "N° 1 («Semana del niño»)");
  assert.deepEqual(plan.envio.audiencia.map((d) => d.mail), ["ana@ej.com", "juan@ej.com"]);
  assert.match(plan.envio.audiencia[0].clave, /^camp-1-[0-9a-f]{8}-[0-9a-f]{8}$/);
  assert.deepEqual(plan.enCola, ["N° 2 («Liquidación»)"]);
  const c = celdas(plan.cambios);
  assert.equal(c[`${HOJA}!A3`], "2");
  assert.match(c[`${HOJA}!J3`], /^En cola: sale cuando termine N° 1/);
  // Armar → a la IA; Probar → muestra a tu mail con el nombre del primer cliente de «Para».
  assert.deepEqual(plan.borradores.map((b) => [b.numero, b.idea, b.para]), [["3", "Día de la madre", "Clientes"]]);
  assert.deepEqual(plan.pruebas.map((p) => [p.para, p.asunto]), [["yo@empresa.com", "[Prueba] Novedades"]]);
  assert.match(plan.pruebas[0].texto, /^Hola Leo: llegó lo nuevo\.\n\n—\nSi no querés recibir más mails como este/);
  // Sin asunto ni mensaje, o con un «Para» que no conocemos: a «Revisar» con el motivo.
  assert.equal(c[`${HOJA}!F6`], "Revisar");
  assert.match(c[`${HOJA}!J6`], /completá «Asunto» y «Mensaje»/);
  assert.match(c[`${HOJA}!J7`], /No conocemos «mayoristas»/);
  assert.deepEqual(plan.desconocidos, ["Archivada"]);
  // Las claves para la web: la prueba y los destinatarios.
  assert.equal(plan.lotes.length, 1);
  assert.equal(plan.lotes[0].split(",").length, 3);
});

prueba("qué hacer: «Para» con segmentos sin la columna, planilla vacía y lotes de 450", () => {
  const sinSegmento = planear(PLANILLA.slice(0, 2), { lista: [["Nombre", "Mail", "Tipo"], ["Ana", "ana@ej.com", "Cliente"]] });
  assert.equal(sinSegmento.envio, null);
  assert.match(celdas(sinSegmento.cambios)[`${HOJA}!J2`], /no tiene la columna «Segmento»/);
  const vacia = planear([]);
  assert.deepEqual(vacia.nuevas.map((n) => n.values[0][0]), TITULOS);
  const muchos = [["Mail", "Segmento"], ...Array.from({ length: 1000 }, (_, i) => [`c${i}@ej.com`, "VIP"])];
  const grande = planear([TITULOS, ["1", "x", "VIP", "Hola", "Hola", "Enviar"]], { lista: muchos });
  assert.deepEqual(grande.lotes.map((l) => l.split(",").length), [450, 450, 100]);
});

const plan = planear(PLANILLA);
const elegir = (nuevas, cambios = {}, p = plan) =>
  correr("elegir-los-de-esta-vuelta.js", {
    nodos: {
      "Qué hacer": items(p),
      "Datos de la configuración": items({ ...config, ...cambios }),
      "Filtrar los ya hechos": items(...nuevas.map((n) => ({ nuevas: n }))),
    },
  })[0].json;

prueba("elegir: los que faltan, hasta lo de cada vuelta y lo que queda del día", () => {
  const todas = [plan.pruebas[0].clave, ...plan.envio.audiencia.map((d) => d.clave)];
  const e = elegir([todas.slice(0, 2), todas.slice(2)]);
  assert.deepEqual([e.pruebas.length, e.lote.map((d) => d.mail), e.pendientes, e.topeDelDia], [1, ["ana@ej.com", "juan@ej.com"], 2, false]);
  const soloJuan = elegir([[plan.envio.audiencia[1].clave]]);
  assert.deepEqual([soloJuan.pruebas.length, soloJuan.lote.map((d) => d.mail), soloJuan.pendientes], [0, ["juan@ej.com"], 1]);
  const conTope = elegir([todas], { porDia: 301 }, { ...plan, envio: { ...plan.envio, enviadosHoy: 300 } });
  assert.deepEqual([conTope.lote.length, conTope.topeDelDia], [1, true]);
});

prueba("mails: el nombre de cada cliente, sin los que se dieron de baja y con el link de baja", () => {
  const elegidos = elegir([[plan.pruebas[0].clave, ...plan.envio.audiencia.map((d) => d.clave)]]);
  const mails = correr("mails-de-esta-vuelta.js", {
    nodos: {
      "Qué hacer": items(plan),
      "Elegir los de esta vuelta": items(elegidos),
      "Datos de la configuración": items(config),
      "Pedir las bajas": items({ ok: true, bajas: ["juan@ej.com"], links: { "ana@ej.com": "https://app/baja/a" } }),
    },
  }).map((i) => i.json);
  assert.deepEqual(mails.map((m) => [m.tipo, m.para]), [["prueba", "yo@empresa.com"], ["campania", "ana@ej.com"]]);
  assert.equal(mails[1].asunto, "Un regalo para vos, Ana");
  assert.equal(mails[1].texto, "Hola Ana:\n\n20% en juguetes de madera.\n\nMuebles Sur\n\n—\nSi no querés recibir más mails como este, podés darte de baja acá:\nhttps://app/baja/a");
  const nada = correr("mails-de-esta-vuelta.js", {
    nodos: { "Qué hacer": items(plan), "Elegir los de esta vuelta": items({ pruebas: [], lote: [] }), "Datos de la configuración": items(config) },
  });
  assert.deepEqual(nada[0].json, { nada: true });
});

prueba("juntar: avance de la campaña, pruebas, borradores de la IA y claves (también las de baja)", () => {
  const elegidos = elegir([[plan.pruebas[0].clave, ...plan.envio.audiencia.map((d) => d.clave)]]);
  const mails = [
    { tipo: "prueba", clave: plan.pruebas[0].clave, quien: plan.pruebas[0].quien, para: "yo@empresa.com" },
    { tipo: "campania", clave: plan.envio.audiencia[0].clave, nombre: "Ana", para: "ana@ej.com" },
  ];
  const borrador = { candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ asunto: "Feliz día", mensaje: "Hola {nombre}: =10% [completar]" }) }] } }] };
  const juntar = (enviadosHoy = 0) =>
    correr("juntar-cambios.js", {
      nodos: {
        "Qué hacer": items({ ...plan, envio: { ...plan.envio, enviadosHoy } }),
        "Elegir los de esta vuelta": items(elegidos),
        "Pedir las bajas": items({ ok: true, bajas: ["juan@ej.com"], links: {} }),
        "Mails de esta vuelta": items(...mails),
        "Mandar los mails": items({ id: "1" }, { id: "2" }),
        "Pedir los borradores": items(...correr("pedir-borradores.js", { nodos: { "Qué hacer": items(plan), "Datos de la configuración": items(config) } }).map((i) => i.json)),
        "Armar con IA": items(borrador),
      },
    })[0].json;
  const j = juntar();
  const c = celdas(j.cuerpo.data);
  // Ana salió y Juan se había dado de baja: la campaña terminó.
  assert.deepEqual(j.campania, { quien: "N° 1 («Semana del niño»)", salieron: 1, deBaja: 1, quedan: 0, total: 2, fallaron: 0 });
  assert.equal(c[`${HOJA}!F2`], "Enviada");
  assert.equal(c[`${HOJA}!G2`], 2);
  assert.match(c[`${HOJA}!H2`], /^\d{4}-\d{2}-\d{2}: 1$/);
  assert.match(c[`${HOJA}!J2`], /^Terminada \(.*\): 2 clientes en «Para»; les escribimos a todos menos a los que se dieron de baja\.$/);
  // La prueba: a «Revisar».
  assert.equal(c[`${HOJA}!F5`], "Revisar");
  assert.match(c[`${HOJA}!J5`], /^Prueba enviada a yo@empresa\.com/);
  // El borrador: asunto y mensaje (sin fórmulas), a «Revisar».
  assert.deepEqual([c[`${HOJA}!D4`], c[`${HOJA}!E4`], c[`${HOJA}!F4`]], ["Feliz día", "Hola {nombre}: =10% [completar]", "Revisar"]);
  assert.equal(j.claves.split(",").length, 3, "la prueba, Ana y Juan (de baja)");

  const detalle = correr("armar-detalle.js", {
    nodos: { "Qué hacer": items(plan), "Juntar los cambios": items(j), "Anotar en la planilla": items({}) },
  })[0].json;
  assert.equal(
    detalle.detalle,
    "Campaña N° 1 («Semana del niño»): salió 1 mail (1 persona se había dado de baja: no le escribimos); terminó (2 clientes). Te mandamos la prueba de N° 4 («Novedades»). La IA armó N° 3 («Día de la madre»): quedaron en «Revisar». En cola: N° 2 («Liquidación») (las campañas salen de a una). Estados que no conocemos (no hicimos nada): «Archivada».",
  );
  assert.equal(detalle.registrar, true);
});

prueba("pedir los borradores: la idea, «Para» y la información del negocio, sin inventar precios", () => {
  const [b] = correr("pedir-borradores.js", { nodos: { "Qué hacer": items(plan), "Datos de la configuración": items(config) } }).map((i) => i.json);
  const sistema = b.pedidoIA.system_instruction.parts[0].text;
  assert.match(sistema, /«Muebles Sur»/);
  assert.match(sistema, /no inventes precios, descuentos/);
  assert.match(sistema, /Mueblería en Bahía Blanca\./);
  assert.match(b.pedidoIA.contents[0].parts[0].text, /^Idea de la campaña: Día de la madre\nPara: Clientes/);
});

terminar();
