// Prueba el código de los nodos Code con planillas de contactos y de ventas simuladas.
//   node n8n/fuentes/consultas-sin-compra/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const serial = (iso) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000;
const config = {
  planillaContactos: "C1",
  gidContactos: "",
  planillaVentas: "V1",
  gidVentas: "",
  dias: 7,
  emailVendedor: "ventas@empresa.com",
  asunto: "¿Te quedó alguna duda, {nombre}?",
  texto: "Hola {nombre}: ¿pudiste ver lo que te mandamos? Cualquier cosa, respondé este mail.\n\n{empresa}",
  empresa: "Ferretería Norte",
  pendientes: "",
  pendientesGid: "",
};

const contactos = [
  ["Fecha", "Nombre", "Email", "Teléfono", "Mensaje"],
  [`${dia(-8)} 10:32`, "Lucía Fernández", "Lucia@Ejemplo.com", "11 5555-0142", "Quiero un presupuesto para 20 unidades."],
  [`${dia(-9)} 09:00`, "Juan Pérez", "juan@ejemplo.com", "", "¿Tienen envíos?"],
  [`${dia(-10)} 18:00`, "Ana López", "ana@ejemplo.com", "", "Precio del taladro"],
  [`${dia(-3)} 11:00`, "Reciente", "reciente@ejemplo.com", "", "Hola"],
  [`${dia(-40)} 11:00`, "Muy vieja", "vieja@ejemplo.com", "", "Hola"],
  [`${dia(-12)} 11:00`, "Ana López", "ana@ejemplo.com", "", "Primera consulta"],
  [`${dia(-8)} 12:00`, "Sin mail", "", "11 4444", "Llamame"],
];
const ventas = [
  ["Fecha", "Cliente", "Detalle", "Monto", "Mail"],
  [serial(dia(-9)) + 0.5, "Juan Pérez", "Tornillos", 15000, "juan@ejemplo.com"], // compró el día que consultó
  [dia(-11), "Ana López", "Clavos", 5000, "ana@ejemplo.com"], // compró antes de su última consulta
];
const leidas = (c = contactos, v = ventas) => items(grilla({ Clientes: c }), grilla({ Ventas: v }));
const seguir = (extra = {}, entrada = leidas()) =>
  correr("a-quienes-seguir.js", {
    entrada,
    nodos: {
      "Datos de la configuración": items({ ...config, ...extra }),
      "Planillas a leer": correr("planillas-a-leer.js", { entrada: items(config) }),
    },
  })[0].json;

prueba("a quiénes seguir: consultaron hace 7 días o más (y menos de 21) y no compraron desde entonces", () => {
  const plan = seguir();
  assert.equal(plan.contactos, 5);
  assert.deepEqual(
    plan.candidatos.map((c) => [c.nombre, c.mail, c.fecha, c.dias]),
    [
      ["Ana López", "ana@ejemplo.com", dia(-10), 10],
      ["Lucía Fernández", "lucia@ejemplo.com", dia(-8), 8],
    ],
  );
  assert.equal(plan.candidatos[1].clave, `sincompra-lucia_ejemplo_com-${dia(-8).replace(/-/g, "_")}`);
  assert.equal(plan.ids, plan.candidatos.map((c) => c.clave).join(","));
  assert.deepEqual(seguir({ dias: 30 }).candidatos.map((c) => c.nombre), ["Muy vieja"]);
  assert.equal(seguir({ dias: 50 }).candidatos.length, 0);
});

prueba("a quiénes seguir: sin las columnas que hacen falta, avisa", () => {
  assert.throws(() => seguir({}, leidas(contactos, [["Fecha", "Cliente", "Monto"]])), /^Error: vz: En tu planilla de ventas falta la columna «Mail»/);
  assert.throws(() => seguir({}, leidas([["Nombre", "Mensaje"]])), /^Error: vz: En tu planilla de contactos falta la columna «Fecha»/);
});

const plan = seguir();
const losNuevos = (nuevas, extra = {}) =>
  correr("los-nuevos.js", {
    entrada: items({ nuevas }),
    nodos: { "Datos de la configuración": items({ ...config, ...extra }), "A quiénes seguir": items(plan) },
  })[0].json;

prueba("los nuevos: la lista para el vendedor y un mail por persona", () => {
  const r = losNuevos(plan.candidatos.map((c) => c.clave));
  assert.equal(r.aviso.asunto, "2 contactos consultaron y todavía no compraron");
  assert.match(r.aviso.texto, /^Estas personas consultaron hace 7 días o más y no aparecen en tu planilla de ventas:\n\n• Ana López — ana@ejemplo\.com\. Consultó el /);
  assert.match(r.aviso.texto, /• Lucía Fernández — lucia@ejemplo\.com, 11 5555-0142\. Consultó el .* \(hace 8 días\): «Quiero un presupuesto para 20 unidades\.»/);
  assert.match(r.aviso.texto, /Les mandamos tu mensaje de seguimiento/);
  assert.deepEqual(r.mails[1], {
    para: "lucia@ejemplo.com",
    nombre: "Lucía Fernández",
    asunto: "¿Te quedó alguna duda, Lucía?",
    texto: "Hola Lucía: ¿pudiste ver lo que te mandamos? Cualquier cosa, respondé este mail.\n\nFerretería Norte",
  });
  assert.equal(r.claves, plan.ids);
});

prueba("los nuevos: solo los no avisados; sin mensaje no se le escribe a nadie", () => {
  const r = losNuevos([plan.candidatos[1].clave], { texto: "  " });
  assert.equal(r.nuevos.length, 1);
  assert.equal(r.aviso.asunto, "Lucía Fernández consultó y todavía no compró");
  assert.match(r.aviso.texto, /^Esta persona consultó/);
  assert.deepEqual(r.mails, []);
  assert.equal(losNuevos([]).nuevos.length, 0);
});

const nuevos = losNuevos(plan.candidatos.map((c) => c.clave));
prueba("qué anotar: una tarea por persona, para hoy", () => {
  const { tareas } = correr("que-anotar.js", { nodos: { "Los nuevos": items(nuevos) } })[0].json;
  assert.equal(tareas.length, 2);
  assert.match(tareas[1].detalle, /^Contactar a Lucía Fernández \(lucia@ejemplo\.com, 11 5555-0142\): consultó el \d\d\/\d\d\/\d{4} y todavía no compró$/);
  assert.equal(tareas[1].vence, hoy);
});

prueba("un mail por cliente: sin los que se dieron de baja; si no queda ninguno, «nada»", () => {
  const unMail = (bajas) =>
    correr("un-mail-por-cliente.js", { nodos: { "Los nuevos": items(nuevos), "Pedir las bajas": items(bajas) } }).map((i) => i.json);
  const todos = nuevos.mails.map((m) => m.para);
  const conLinks = unMail({ ok: true, bajas: [todos[0]], links: Object.fromEntries(todos.map((m) => [m, "https://app/baja/x"])) });
  assert.deepEqual(conLinks.map((m) => m.para), todos.slice(1));
  assert.match(conLinks[0].texto, /podés darte de baja acá:\nhttps:\/\/app\/baja\/x$/);
  assert.deepEqual(unMail({ ok: true, bajas: todos, links: {} }), [{ nada: true }]);
});

prueba("detalle: avisados, mails enviados y fallidos, tareas", () => {
  const detalle = (nodos) => correr("armar-detalle.js", { nodos: { "A quiénes seguir": items(plan), ...nodos } })[0].json;
  const nada = detalle({});
  assert.deepEqual(nada, {
    resultado: "ok",
    detalle: "Revisamos 5 contactos: hoy no hay nadie nuevo que haya consultado hace 7 días o más sin comprar.",
    claves: "",
  });
  const todo = detalle({
    "Los nuevos": items(nuevos),
    "Un mail por cliente": items(...nuevos.mails),
    "Mandar los mails": items({ id: "1" }, { error: { message: "x" } }),
    "Qué anotar": items({ tareas: [{}, {}] }),
    "Anotar en pendientes": items({}),
  });
  assert.equal(todo.resultado, "error");
  assert.equal(
    todo.detalle,
    "Consultaron y todavía no compraron: Ana López, Lucía Fernández. Te mandamos la lista. Les escribimos a Ana López. " +
      "No pudimos escribirle a Lucía Fernández. 2 tareas anotadas en tu planilla de pendientes.",
  );
  assert.equal(todo.claves, plan.ids);
});

terminar();
