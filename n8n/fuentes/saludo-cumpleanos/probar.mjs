// Prueba el código de los nodos Code con una planilla de clientes simulada.
//   node n8n/fuentes/saludo-cumpleanos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  asunto: "¡Feliz cumpleaños, {nombre}!",
  texto: "¡Feliz cumpleaños, {nombre}! Te saluda todo el equipo de {empresa}.",
  empresa: "Ferretería Norte",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const [anio, mes, dia] = hoy.split("-");
const serial = (iso) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000;
const nodos = { "Datos de la configuración": items(config) };
const planear = (values, extra = {}) =>
  correr("a-quienes-escribirles.js", { entrada: items({ values }), nodos: { ...nodos, ...extra } })[0].json;

const planilla = [
  ["Nombre", "Mail", "Cumpleaños"],
  ["Ana López", "ana@ejemplo.com", serial(`1990-${mes}-${dia}`)], // fecha completa (número de serie)
  ["Juan Pérez", "juan@ejemplo.com", `${dia}/${mes}`], // solo día y mes
  ["Sin Mail", "", `${dia}/${mes}/1985`],
  ["Otro Día", "otro@ejemplo.com", "01/01/1980"],
  ["Sin fecha", "x@ejemplo.com", ""],
];

prueba("elegir la pestaña", () => {
  const hojas = { sheets: [{ properties: { sheetId: 0, title: "Ventas" } }, { properties: { sheetId: 5, title: "Clientes" } }] };
  const r = correr("elegir-pestania.js", { entrada: items(hojas), nodos })[0].json;
  assert.deepEqual(r, { hoja: "'Clientes'", titulo: "Clientes" });
});

prueba("a quiénes escribirles: los que cumplen hoy, con su saludo y una clave por año", () => {
  const plan = planear(planilla);
  assert.equal(plan.revisados, 4);
  assert.deepEqual(plan.sinMail, ["Sin Mail"]);
  assert.deepEqual(plan.candidatos.map((c) => [c.para, c.nombre, c.asunto]), [
    ["ana@ejemplo.com", "Ana López", "¡Feliz cumpleaños, Ana!"],
    ["juan@ejemplo.com", "Juan Pérez", "¡Feliz cumpleaños, Juan!"],
  ]);
  assert.equal(plan.candidatos[0].texto, "¡Feliz cumpleaños, Ana! Te saluda todo el equipo de Ferretería Norte.");
  assert.equal(plan.candidatos[0].clave, `cumple-${anio}-ana_ejemplo_com`);
  assert.equal(plan.ids, `cumple-${anio}-ana_ejemplo_com,cumple-${anio}-juan_ejemplo_com`);
  assert.match(plan.ids, /^[A-Za-z0-9_,-]+$/);
});

prueba("a quiénes escribirles: sin las columnas que hacen falta avisa", () => {
  assert.throws(() => planear([["Nombre", "Mail"], ["A", "a@b.com"]]), /^Error: vz: .*«Cumpleaños»/);
  assert.throws(() => planear([["Nombre", "Cumpleaños"], ["A", "01/01"]]), /^Error: vz: .*«Mail»/);
});

prueba("armar el detalle: nadie, enviados, fallidos y sin mail", () => {
  const plan = planear(planilla);
  const detalle = (resultado) =>
    correr("armar-detalle.js", {
      nodos: { "A quiénes escribirles": items(plan), ...(resultado ? { "Resultado de los envíos": items(resultado) } : {}) },
    })[0].json;
  const nadie = correr("armar-detalle.js", {
    nodos: { "A quiénes escribirles": items({ revisados: 40, sinMail: [], candidatos: [] }) },
  })[0].json;
  assert.deepEqual(nadie, { resultado: "ok", detalle: "Revisamos 40 clientes: hoy no cumple años ninguno.", claves: "" });

  const [ana, juan] = plan.candidatos;
  const ok = detalle({ enviados: [ana, juan], fallidos: [], claves: `${ana.clave},${juan.clave}` });
  assert.equal(ok.resultado, "ok");
  assert.equal(ok.detalle, "Saludamos por su cumpleaños a Ana López, Juan Pérez. Sin Mail cumple años hoy pero no tiene mail en la planilla.");
  assert.equal(ok.claves, `${ana.clave},${juan.clave}`);

  const falla = detalle({ enviados: [ana], fallidos: [juan], claves: ana.clave });
  assert.equal(falla.resultado, "error");
  assert.match(falla.detalle, /No pudimos escribirle a Juan Pérez: lo volvemos a intentar\./);
  assert.equal(falla.claves, ana.clave);
});

prueba("mails a clientes: solo los nuevos, y el resultado con las claves de los que salieron", () => {
  const plan = planear(planilla);
  const [ana, juan] = plan.candidatos;
  const unMail = (nuevas, extra = {}) =>
    correr("../mails-a-clientes/un-mail-por-cliente.js", {
      nodos: { "A quiénes escribirles": items(plan), "Filtrar los ya enviados": items({ nuevas }), ...extra },
    }).map((m) => m.json);
  assert.deepEqual(unMail([juan.clave]).map((m) => m.para), ["juan@ejemplo.com"]);
  assert.deepEqual(unMail([]), []);
  // Mails promocionales: sin los que se dieron de baja y con el link de baja al final.
  const bajas = { "Pedir las bajas": items({ ok: true, bajas: ["juan@ejemplo.com"], links: { "ana@ejemplo.com": "https://app/baja/abc" } }) };
  const conBaja = unMail([ana.clave, juan.clave], bajas);
  assert.deepEqual(conBaja.map((m) => m.para), ["ana@ejemplo.com"]);
  assert.match(conBaja[0].texto, /\n\n—\nSi no querés recibir más mails como este, podés darte de baja acá:\nhttps:\/\/app\/baja\/abc$/);
  assert.equal(conBaja[0].texto.startsWith(ana.texto.trimEnd()), true);

  const resultado = correr("../mails-a-clientes/resultado-envios.js", {
    entrada: items({ id: "m1" }, { error: { message: "x" } }),
    nodos: { "Un mail por cliente": items(ana, juan) },
  })[0].json;
  assert.deepEqual(resultado.enviados.map((m) => m.nombre), ["Ana López"]);
  assert.deepEqual(resultado.fallidos.map((m) => m.nombre), ["Juan Pérez"]);
  assert.equal(resultado.claves, ana.clave);
});

terminar();
