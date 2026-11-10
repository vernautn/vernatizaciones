// Prueba el código de los nodos de «Vencimientos de documentos y capacitaciones».
//   node n8n/fuentes/vencimientos-documentos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => new Date(Date.parse(`${hoy}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const dmy = (iso) => iso.split("-").reverse().join("/");
// Como llega de Sheets con UNFORMATTED_VALUE: las fechas son números de serie.
const serial = (iso) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000);
const config = { planilla: "D", gid: "", diasAntes: 30, destinatarios: "vos@empresa.com", empresa: "Panadería Sol" };
const TITULOS = ["Documento", "Tipo", "Persona", "Mail", "Vence", "Avisar con (días)", "Estado"];
const queVence = (filas, extra = {}) =>
  correr("que-vence.js", { entrada: items({ values: [TITULOS, ...filas] }), nodos: { "Datos de la configuración": items({ ...config, ...extra }) } })[0].json;
const lineasDe = (r, mail) => r.avisos.find((a) => a.mail === mail)?.items.map((i) => i.linea) ?? [];

prueba("pestaña: por nombre o la primera", () => {
  const elegir = (titulos) =>
    correr("elegir-pestania.js", {
      entrada: items({ sheets: titulos.map((title, sheetId) => ({ properties: { sheetId, title } })) }),
      nodos: { "Datos de la configuración": items(config) },
    })[0].json.titulo;
  assert.equal(elegir(["Ventas", "Vencimientos 2026"]), "Vencimientos 2026");
  assert.equal(elegir(["Hoja 1"]), "Hoja 1");
});

prueba("qué vence: cada fila con su etapa; lo resuelto y lo lejano, afuera", () => {
  const r = queVence([
    ["Contrato de alquiler", "Contrato", "", "", serial(dia(45)), 60, "Vigente"],
    ["Seguro del local", "Seguro", "", "", serial(dia(5)), "", ""],
    ["Habilitación municipal", "Habilitación", "", "", serial(dia(0)), "", ""],
    ["Matafuegos", "Seguridad", "Juan Pérez", "juan@empresa.com", serial(dia(-10)), "", ""],
    ["Curso de manipulación de alimentos", "Capacitación", "Ana López", "ana@empresa.com", dia(1), "", ""],
    ["Charla de seguridad", "Capacitación", "", "", serial(dia(-2)), "", ""],
    ["Libreta sanitaria", "", "Ana López", "ana@empresa.com", serial(dia(20)), "", "Renovado"],
    ["Seguro del auto", "Seguro", "", "", serial(dia(90)), "", ""],
    ["ART", "Seguro", "", "", serial(dia(-100)), "", ""],
    ["", "", "", "", serial(dia(3)), "", ""],
  ]);
  assert.equal(r.revisados, 9);
  assert.equal(r.cantidad, 5);
  assert.deepEqual(lineasDe(r, "vos@empresa.com"), [
    `- Matafuegos (Seguridad) — Juan Pérez: venció el ${dmy(dia(-10))} (hace 10 días)`,
    `- Habilitación municipal (Habilitación): vence hoy (${dmy(dia(0))})`,
    `- Curso de manipulación de alimentos (Capacitación) — Ana López: es mañana (${dmy(dia(1))})`,
    `- Seguro del local (Seguro): vence el ${dmy(dia(5))} (en 5 días)`,
    `- Contrato de alquiler (Contrato): vence el ${dmy(dia(45))} (en 45 días)`,
  ]);
  // Cada persona, solo lo suyo (sin su propio nombre en el renglón).
  assert.deepEqual(lineasDe(r, "ana@empresa.com"), [`- Curso de manipulación de alimentos (Capacitación): es mañana (${dmy(dia(1))})`]);
  assert.deepEqual(lineasDe(r, "juan@empresa.com"), [`- Matafuegos (Seguridad): venció el ${dmy(dia(-10))} (hace 10 días)`]);
  for (const id of r.ids.split(",")) assert.match(id, /^[A-Za-z0-9_-]{1,100}$/);
  assert.equal(r.ids.split(",").length, 7);
});

prueba("etapas: una clave por etapa, y los vencidos una vez por semana", () => {
  const claveDe = (n, tipo = "Seguro") => queVence([["Seguro del local", tipo, "", "", serial(dia(n)), "", ""]]).avisos[0]?.items[0].clave;
  // Con 30 días de aviso: 20 días antes es «antes»; 5, «semana»; 1, «mañana»; 0, «hoy».
  // (La fecha cambia entre casos, así que las claves siempre son distintas: se compara la etapa.)
  const etapa = (n, tipo) => claveDe(n, tipo)?.split("-")[2];
  assert.deepEqual([etapa(20), etapa(5), etapa(1), etapa(0)], ["antes", "semana", "maniana", "hoy"]);
  assert.deepEqual([etapa(-1), etapa(-7), etapa(-8), etapa(-60)], ["vencido0", "vencido0", "vencido1", "vencido8"]);
  assert.equal(etapa(-61), undefined);
  assert.equal(etapa(31), undefined);
  // Una capacitación que ya pasó no se reclama.
  assert.equal(etapa(-1, "Capacitación"), undefined);
  // La anticipación de la fila le gana a la de la configuración.
  assert.equal(queVence([["Contrato", "Contrato", "", "", serial(dia(50)), 60, ""]]).cantidad, 1);
  assert.equal(queVence([["Contrato", "Contrato", "", "", serial(dia(50)), "", ""]]).cantidad, 0);
  assert.equal(queVence([["Contrato", "Contrato", "", "", serial(dia(50)), "", ""]], { diasAntes: 90 }).cantidad, 1);
});

prueba("sin las columnas que hacen falta, un error claro; vacía, nada", () => {
  assert.throws(
    () => correr("que-vence.js", { entrada: items({ values: [["Nombre", "Notas"]] }), nodos: { "Datos de la configuración": items(config) } }),
    /vz: A tu planilla de documentos le falta «Vence»/,
  );
  const vacia = correr("que-vence.js", { entrada: items({}), nodos: { "Datos de la configuración": items(config) } })[0].json;
  assert.deepEqual([vacia.revisados, vacia.ids], [0, ""]);
});

const planilla = [
  ["Habilitación municipal", "Habilitación", "", "", serial(dia(0)), "", ""],
  ["Matafuegos", "Seguridad", "Juan Pérez", "juan@empresa.com", serial(dia(-10)), "", ""],
  ["Curso de RCP", "Capacitación", "Ana López", "ana@empresa.com", serial(dia(3)), "", ""],
];
prueba("un mail por persona: solo lo nuevo", () => {
  const r = queVence(planilla);
  const mails = (nuevas) =>
    correr("un-mail-por-persona.js", { entrada: items({ nuevas }), nodos: { "Qué vence": items(r), "Datos de la configuración": items(config) } }).map((x) => x.json);
  const todos = mails(r.ids.split(","));
  assert.deepEqual(todos.map((m) => [m.para, m.cantidad]), [["vos@empresa.com", 3], ["juan@empresa.com", 1], ["ana@empresa.com", 1]]);
  const [empresa, juan, ana] = todos;
  assert.equal(empresa.asunto, "Hoy: 1 vencimiento o capacitación");
  assert.match(empresa.texto, /^Hola:\n\nLo que viene:\n- Habilitación municipal .+\n- Curso de RCP .+\n\nVencidos:\n- Matafuegos .+\n\nCuando renueves uno/);
  assert.equal(juan.asunto, "Documentos vencidos: 1");
  assert.match(juan.texto, /^Hola Juan:\n\nVencidos:\n- Matafuegos \(Seguridad\): venció/);
  assert.match(ana.texto, /^Hola Ana:\n\nPara tener en cuenta:\n- Curso de RCP \(Capacitación\): es el .+ \(en 3 días\)\n\nTe lo recordamos desde Panadería Sol\./);
  assert.equal(ana.asunto, "Vencimientos y capacitaciones: 1 recordatorio");
  // Si a la empresa ya se le avisó todo, solo salen los de las personas.
  const soloPersonas = mails(r.avisos.filter((a) => !a.esLaEmpresa).flatMap((a) => a.items.map((i) => i.clave)));
  assert.deepEqual(soloPersonas.map((m) => m.para), ["juan@empresa.com", "ana@empresa.com"]);
  assert.deepEqual(mails([]), [{ nada: true }]);
});

prueba("una persona que también es destinataria recibe un solo mail", () => {
  const r = queVence([["Curso de RCP", "Capacitación", "Vos", "Vos@Empresa.com", serial(dia(3)), "", ""]]);
  assert.equal(r.avisos.length, 1);
  assert.equal(r.avisos[0].esLaEmpresa, true);
  assert.equal(r.avisos[0].items.length, 1);
});

prueba("detalle: a quiénes se avisó y qué falló", () => {
  const mails = [{ para: "vos@empresa.com", claves: "a,b", cantidad: 2 }, { para: "ana@empresa.com", claves: "c", cantidad: 1 }];
  const detalle = (nodos) => correr("armar-detalle.js", { nodos: { "Qué vence": items({ revisados: 12, cantidad: 2 }), ...nodos } })[0].json;
  assert.deepEqual(detalle({ "Un mail por persona": items(...mails), "Mandar los avisos": items({ id: 1 }, { id: 2 }) }), {
    resultado: "ok",
    detalle: "Revisamos 12 documentos. Les avisamos a vos@empresa.com y ana@empresa.com (3 recordatorios).",
    claves: "a,b,c",
  });
  const fallo = detalle({ "Un mail por persona": items(...mails), "Mandar los avisos": items({ id: 1 }, { error: {} }) });
  assert.deepEqual([fallo.resultado, fallo.claves], ["error", "a,b"]);
  assert.match(fallo.detalle, /No pudimos mandar 1 aviso: lo volvemos a intentar mañana\.$/);
  assert.equal(detalle({ "Un mail por persona": items({ nada: true }) }).detalle, "Revisamos 12 documentos: 2 están por vencer o vencidos, y ya lo habíamos avisado.");
  const nada = correr("armar-detalle.js", { nodos: { "Qué vence": items({ revisados: 5, cantidad: 0 }) } })[0].json;
  assert.deepEqual(nada, { resultado: "ok", detalle: "Revisamos 5 documentos: nada por vencer.", claves: "" });
});

terminar();
