// Prueba el código de los nodos de «Tareas del equipo» con datos simulados.
//   node n8n/fuentes/tareas-equipo/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => new Date(Date.parse(`${hoy}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const dmy = (iso) => iso.split("-").reverse().join("/");
const config = {
  pendientes: "P", pendientesGid: "", equipo: "E", equipoGid: "",
  reglas: "mercado pago, pedido: Ana\nreclamo: juan@empresa.com\nproveedor: Pedro",
  responsablePorDefecto: "", hora: 0, destinatarios: "vos@empresa.com", empresa: "Panadería Sol",
};
const EQUIPO = { Equipo: [["Nombre", "Mail", "Puesto"], ["Ana López", "ana@empresa.com", "Ventas"], ["Juan Pérez", "juan@empresa.com", "Depósito"], ["Pedro Gómez", "", "Compras"]] };
const PENDIENTES = [
  ["Fecha", "Detalle", "Vence", "Estado", "Responsable"],
  [dia(-6), "Llamar al proveedor de harina", dia(-2), "Pendiente", ""],
  [dia(-1), "Preparar el pedido de Carla (pagó por Mercado Pago)", dia(0), "Pendiente", ""],
  [dia(0), "Responderle a Marta el reclamo por la mesa rayada", dia(1), "", ""],
  [dia(-9), "Ordenar el depósito", dia(-3), "Pendiente", "Juan Pérez"],
  [dia(-9), "Renovar el dominio", dia(-5), "Hecha", ""],
  [dia(-4), "Pintar el cartel", dia(9), "Pendiente", ""],
  ["", "", "", "", ""],
];
/** Corre «Qué hacer». aMano: como si la dispararan con «Probar ahora» (si no, por horario). */
function queHacer({ pendientes = PENDIENTES, equipo = EQUIPO, extra = {}, aMano = false } = {}) {
  const planillas = [{ papel: "pendientes", id: "P" }, ...(equipo ? [{ papel: "equipo", id: "E" }] : [])];
  return correr("que-hacer.js", {
    entrada: items(grilla({ Pendientes: pendientes }), ...(equipo ? [grilla(equipo)] : [])),
    nodos: {
      "Datos de la configuración": items({ ...config, ...extra }),
      "Planillas a leer": items(...planillas),
      "Ejecutar ahora": aMano ? items({}) : undefined,
    },
  })[0].json;
}
const de = (r, tipo, mail) => r.avisos.find((a) => a.tipo === tipo && (!mail || a.mail === mail));

prueba("planillas a leer: la del equipo es opcional", () => {
  assert.deepEqual(correr("planillas-a-leer.js", { entrada: items({ ...config, equipo: "" }) }).map((x) => x.json), [{ papel: "pendientes", id: "P" }]);
});

prueba("reparto: según las reglas, sin pisar lo que ya tiene responsable", () => {
  const r = queHacer();
  assert.equal(r.asignadas, 3);
  assert.equal(r.abiertas, 5);
  assert.deepEqual(r.cuerpo.data.map((c) => [c.range, c.values[0][0]]), [
    ["'Pendientes'!E2", "Pedro"],
    ["'Pendientes'!E3", "Ana"],
    ["'Pendientes'!E4", "juan@empresa.com"],
  ]);
  // «Pintar el cartel» no coincide con ninguna regla y no hay persona por defecto: queda sin responsable.
  const conDefecto = queHacer({ extra: { responsablePorDefecto: "Ana López" } });
  assert.equal(conDefecto.asignadas, 4);
  assert.deepEqual(conDefecto.cuerpo.data.at(-1), { range: "'Pendientes'!E7", values: [["Ana López"]] });
});

prueba("reparto: si la planilla no tiene «Responsable», se agrega la columna", () => {
  const sin = PENDIENTES.map((f) => f.slice(0, 4));
  const r = queHacer({ pendientes: sin });
  assert.deepEqual(r.cuerpo.data[0], { range: "'Pendientes'!E1", values: [["Responsable"]] });
  assert.equal(r.cuerpo.data.length, 4);
  // Sin reglas ni persona por defecto no se escribe nada.
  assert.equal(queHacer({ pendientes: sin, extra: { reglas: "" } }).hayQueAnotar, false);
});

prueba("tareas nuevas: un aviso por responsable con mail (las recién repartidas y las de los últimos días)", () => {
  const r = queHacer({ extra: { hora: 24 } }); // todavía no es la hora del resumen
  const nuevas = r.avisos.filter((a) => a.tipo === "nuevas");
  assert.deepEqual(nuevas.map((a) => [a.mail, a.nombre, a.tareas.length]), [["ana@empresa.com", "Ana", 1], ["juan@empresa.com", "Juan", 1]]);
  assert.equal(nuevas[0].tareas[0].linea, "- Preparar el pedido de Carla (pagó por Mercado Pago) (para hoy)");
  // «Ordenar el depósito» es de Juan, pero es vieja: no es «nueva» (va en el resumen). Pedro no tiene mail.
  assert.equal(nuevas[1].tareas[0].linea, "- Responderle a Marta el reclamo por la mesa rayada (para mañana)");
  assert.equal(r.avisos.filter((a) => a.tipo !== "nuevas").length, 0);
  for (const id of r.ids.split(",")) assert.match(id, /^[A-Za-z0-9_-]{1,100}$/);
});

prueba("resumen del día: a cada persona lo suyo y a vos las vencidas", () => {
  const r = queHacer();
  const juan = de(r, "resumen", "juan@empresa.com");
  assert.equal(juan.asunto, "Tus tareas de hoy: 1 vencida");
  assert.equal(juan.cuerpo, `Vencidas:\n- Ordenar el depósito (venció el ${dmy(dia(-3))}, hace 3 días)\n\nPara mañana:\n- Responderle a Marta el reclamo por la mesa rayada`);
  const ana = de(r, "resumen", "ana@empresa.com");
  assert.equal(ana.asunto, "Tus tareas de hoy: 1 para hoy");
  const vencidas = de(r, "vencidas");
  assert.equal(vencidas.mail, "vos@empresa.com");
  assert.equal(vencidas.asunto, "Tareas vencidas: 2");
  assert.match(vencidas.cuerpo, /^Hay 2 tareas vencidas en tu planilla de pendientes:\n- Ordenar el depósito \(venció el .+\) — Juan Pérez\n- Llamar al proveedor de harina \(venció el .+\) — Pedro/);
  assert.match(vencidas.cuerpo, /No sabemos el mail de Pedro: escribí su mail en «Responsable» o sumalo a la planilla del equipo y le avisamos\.$/);
  // Las claves del resumen son por día.
  assert.ok(juan.clave.includes(hoy.replaceAll("-", "_")));
  // Antes de la hora elegida no sale el resumen; a mano, sí.
  assert.equal(queHacer({ extra: { hora: 24 } }).avisos.some((a) => a.tipo === "resumen"), false);
  assert.equal(queHacer({ extra: { hora: 24 }, aMano: true }).avisos.some((a) => a.tipo === "resumen"), true);
});

prueba("sin planilla del equipo: los mails salen de «Responsable»", () => {
  const r = queHacer({ equipo: null, extra: { hora: 24 } });
  assert.deepEqual(r.avisos.filter((a) => a.tipo === "nuevas").map((a) => [a.mail, a.nombre]), [["juan@empresa.com", ""]]);
});

prueba("planilla vacía o sin «Detalle»", () => {
  assert.deepEqual(queHacer({ pendientes: [] }).avisos, []);
  assert.equal(queHacer({ pendientes: [["Fecha", "Detalle"]] }).ids, "");
  assert.throws(() => queHacer({ pendientes: [["Fecha", "Notas"], [dia(0), "x"]] }), /vz: A la planilla de pendientes le falta «Detalle»/);
});

// --- Los mails y el Historial ---
prueba("un mail por persona: solo lo que no se avisó", () => {
  const r = queHacer();
  const mails = (nuevas) =>
    correr("un-mail-por-persona.js", { entrada: items({ nuevas }), nodos: { "Qué hacer": items(r), "Datos de la configuración": items(config) } }).map((x) => x.json);
  const todos = mails(r.ids.split(","));
  // A Ana y a Juan les tocan tareas nuevas y el resumen en la misma vuelta: un solo mail para cada uno.
  assert.deepEqual(todos.map((m) => [m.tipo, m.para, m.tareasNuevas]), [["resumen", "ana@empresa.com", 1], ["resumen", "juan@empresa.com", 1], ["vencidas", "vos@empresa.com", 0]]);
  assert.equal(todos[0].asunto, "Tus tareas de hoy: 1 para hoy");
  assert.match(todos[0].texto, /^Hola Ana:\n\nTe asignaron esta tarea:\n- Preparar el pedido de Carla .+\n\nTus tareas de hoy:\n\nPara hoy:\n- Preparar el pedido de Carla .+\n\nCuando termines una, poné «Hecha» en «Estado» en la planilla de pendientes\.\n\nPanadería Sol$/);
  assert.equal(todos[0].claves.split(",").length, 2);
  assert.match(todos[2].texto, /^Hola:\n\nHay 2 tareas vencidas/);
  // Fuera de la hora del resumen, la tarea nueva va sola.
  const ana = r.avisos.find((a) => a.tipo === "nuevas" && a.mail === "ana@empresa.com");
  const [sola] = mails(ana.tareas.map((t) => t.clave));
  assert.deepEqual([sola.tipo, sola.asunto], ["nuevas", "Tenés una tarea nueva"]);
  assert.match(sola.texto, /^Hola Ana:\n\nTe asignaron esta tarea:\n- Preparar el pedido de Carla .+\n\nCuando la termines, poné «Hecha» en «Estado» en la planilla de pendientes\.\n\nPanadería Sol$/);
  // En la vuelta siguiente (todo avisado): nada.
  assert.deepEqual(mails([]), [{ nada: true }]);
  // Solo el resumen de Juan quedó sin mandar.
  const juan = r.avisos.find((a) => a.tipo === "resumen" && a.mail === "juan@empresa.com");
  assert.deepEqual(mails([juan.clave]).map((m) => [m.tipo, m.para]), [["resumen", "juan@empresa.com"]]);
});

prueba("detalle: solo se anota si pasó algo", () => {
  const base = { asignadas: 0, abiertas: 5, hayQueAnotar: false, aMano: false };
  const detalle = (que, nodos = {}) => correr("armar-detalle.js", { nodos: { "Qué hacer": items({ ...base, ...que }), ...nodos } })[0].json;
  assert.equal(detalle({}).registrar, false);
  assert.deepEqual(detalle({ aMano: true }), { registrar: true, resultado: "ok", detalle: "5 tareas abiertas: nada nuevo para repartir ni para avisar.", claves: "" });
  const mails = [{ tipo: "nuevas", para: "ana@empresa.com", claves: "t1,t2", tareasNuevas: 2 }, { tipo: "vencidas", para: "vos@empresa.com", claves: "v1", tareasNuevas: 0 }];
  const bien = detalle({ asignadas: 3, hayQueAnotar: true }, { "Anotar los responsables": items({}), "Un mail por persona": items(...mails), "Mandar los avisos": items({ id: 1 }, { id: 2 }) });
  assert.deepEqual(bien, {
    registrar: true,
    resultado: "ok",
    detalle: "Repartimos 3 tareas según tus reglas. Les avisamos 2 tareas nuevas a ana@empresa.com. Te mandamos las tareas vencidas.",
    claves: "t1,t2,v1",
  });
  const mal = detalle({ asignadas: 3, hayQueAnotar: true }, { "Anotar los responsables": items({ error: {} }), "Un mail por persona": items(...mails), "Mandar los avisos": items({ id: 1 }, { error: {} }) });
  assert.deepEqual([mal.resultado, mal.claves], ["error", "t1,t2"]);
  assert.match(mal.detalle, /No pudimos anotar los responsables.*No pudimos mandar 1 aviso/);
});

terminar();
