// Prueba el código de los nodos de «Equipo: ingresos, egresos y ausencias».
//   node n8n/fuentes/equipo/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => new Date(Date.parse(`${hoy}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const dmy = (iso) => iso.split("-").reverse().join("/");
const config = {
  equipo: "E", equipoGid: "", ausencias: "A", ausenciasGid: "", pendientes: "P", pendientesGid: "",
  pasosIngreso: "Preparar su lugar de trabajo | Juan\n- Crearle el mail y los usuarios\n\nExplicarle horarios y tareas",
  pasosEgreso: "Pedirle las llaves\nQuitarle los accesos | vos@empresa.com",
  bienvenida: "Hola {nombre}:\n\nTe esperamos el {fecha} para empezar en {puesto}.\n\n{empresa}",
  destinatarios: "vos@empresa.com", empresa: "Panadería Sol",
};
const EQUIPO = {
  Equipo: [
    ["Nombre", "Mail", "Puesto", "Ingreso", "Egreso", "Estado"],
    ["Ana López", "ana@empresa.com", "Ventas", "2025-03-01", "", "Activo"],
    ["Juan Pérez", "juan@empresa.com", "Depósito", "2024-08-15", dia(5), "Activo"],
    ["Carla Nueva", "carla@empresa.com", "Atención al cliente", dia(3), "", ""],
    ["Pedro Sin Mail", "", "Reparto", dia(-2), "", ""],
    ["Vieja Alta", "v@empresa.com", "Caja", dia(-30), "", ""],
    ["Lejana Alta", "l@empresa.com", "Caja", dia(40), "", ""],
    ["Vieja Baja", "", "Caja", "2023-01-01", dia(-20), "Baja"],
  ],
};
const AUSENCIAS = {
  Ausencias: [
    ["Nombre", "Desde", "Hasta", "Motivo"],
    ["Ana López", dia(2), dia(9), "Vacaciones"],
    ["Juan Pérez", dia(-20), dia(-15), "Licencia médica"],
    ["Juan", dia(0), "", "Trámite"],
    ["Ana López", dia(30), dia(40), "Vacaciones"],
  ],
};
const PENDIENTES = {
  Pendientes: [
    ["Fecha", "Detalle", "Vence", "Estado", "Responsable"],
    [dia(-1), "Llamar a Marta por el reclamo", dia(4), "Pendiente", "Ana"],
    [dia(-1), "Cerrar la caja del mes", dia(20), "Pendiente", "ana@empresa.com"],
    [dia(-1), "Mandar el presupuesto a Luis", dia(3), "Hecha", "Ana López"],
    [dia(-5), "Ordenar el depósito", dia(-1), "Pendiente", "Juan Pérez"],
  ],
};
function quePasa({ equipo = EQUIPO, ausencias = AUSENCIAS, pendientes = PENDIENTES, extra = {} } = {}) {
  const planillas = [["equipo", equipo], ["ausencias", ausencias], ["pendientes", pendientes]].filter(([, p]) => p);
  return correr("que-pasa.js", {
    entrada: items(...planillas.map(([, p]) => grilla(p))),
    nodos: { "Datos de la configuración": items({ ...config, ...extra }), "Planillas a leer": items(...planillas.map(([papel]) => ({ papel, id: papel }))) },
  })[0].json;
}

prueba("planillas a leer: ausencias y pendientes son opcionales", () => {
  assert.deepEqual(correr("planillas-a-leer.js", { entrada: items({ ...config, ausencias: "", pendientes: "" }) }).map((x) => x.json), [{ papel: "equipo", id: "E" }]);
});

prueba("qué pasa: ingresos, egresos y ausencias cercanos (lo viejo y lo lejano, no)", () => {
  const r = quePasa();
  assert.equal(r.personas, 7);
  assert.deepEqual(r.altas.map((a) => [a.nombre, a.dias]), [["Carla Nueva", 3], ["Pedro Sin Mail", -2]]);
  assert.deepEqual(r.bajas.map((b) => [b.nombre, b.dias]), [["Juan Pérez", 5]]);
  assert.deepEqual(r.ausencias.map((a) => [a.nombre, a.motivo, a.dias, a.yaEmpezo]), [["Ana López", "Vacaciones", 8, false], ["Juan", "Trámite", 1, true]]);
  // Las tareas de Ana para esos días (por nombre o por mail; la hecha y la de más adelante, no).
  assert.deepEqual(r.ausencias[0].tareas, [`Llamar a Marta por el reclamo (para el ${dmy(dia(4))})`]);
  // «Juan» es Juan Pérez: su tarea vencida aparece.
  assert.deepEqual(r.ausencias[1].tareas, [`Ordenar el depósito (venció el ${dmy(dia(-1))})`]);
  // Claves: alta + bienvenida de Carla (tiene mail), alta de Pedro, baja de Juan y dos ausencias.
  assert.equal(r.ids.split(",").length, 6);
  for (const id of r.ids.split(",")) assert.match(id, /^[A-Za-z0-9_-]{1,100}$/);
  // Sin texto de bienvenida no se piden esas claves.
  assert.equal(quePasa({ extra: { bienvenida: "" } }).ids.split(",").length, 5);
});

prueba("qué pasa: solo con la planilla del equipo; sin «Nombre», un error claro", () => {
  const r = quePasa({ ausencias: null, pendientes: null });
  assert.deepEqual([r.altas.length, r.bajas.length, r.ausencias.length], [2, 1, 0]);
  assert.throws(() => quePasa({ equipo: { Equipo: [["Mail"], ["a@b.com"]] } }), /vz: A tu planilla del equipo le falta la columna «Nombre»/);
  assert.throws(() => quePasa({ ausencias: { Ausencias: [["Nombre", "Motivo"], ["Ana", "x"]] } }), /vz: A tu planilla de ausencias le falta «Desde»/);
  assert.equal(quePasa({ equipo: { Equipo: [["Nombre", "Ingreso"]] }, ausencias: null, pendientes: null }).ids, "");
});

const todo = quePasa();
const anotar = (nuevas, extra = {}) =>
  correr("que-anotar.js", { entrada: items({ nuevas }), nodos: { "Qué pasa": items(todo), "Datos de la configuración": items({ ...config, ...extra }) } })[0].json;
prueba("qué anotar: los pasos de cada ingreso y egreso nuevo, como tareas", () => {
  const n = anotar(todo.ids.split(","));
  assert.equal(n.nada, false);
  assert.deepEqual(n.pasosIngreso, ["Preparar su lugar de trabajo (Juan)", "Crearle el mail y los usuarios", "Explicarle horarios y tareas"]);
  assert.equal(n.tareas.length, 3 * 2 + 2);
  assert.deepEqual(n.tareas[0], { detalle: `Preparar su lugar de trabajo — ingreso de Carla Nueva (${dmy(dia(3))})`, vence: dia(3), responsable: "Juan" });
  // Pedro ya empezó: sus tareas son para hoy.
  assert.equal(n.tareas[3].vence, hoy);
  assert.deepEqual(n.tareas.at(-1), { detalle: `Quitarle los accesos — egreso de Juan Pérez (${dmy(dia(5))})`, vence: dia(5), responsable: "vos@empresa.com" });
  assert.deepEqual(n.bienvenidas.map((b) => b.nombre), ["Carla Nueva"]);
  // Lo ya avisado no vuelve a anotarse.
  const nada = anotar([]);
  assert.deepEqual([nada.nada, nada.tareas.length, nada.bienvenidas.length], [true, 0, 0]);
  // Quedó pendiente solo la bienvenida (ayer falló ese mail).
  const soloBienvenida = anotar([todo.altas[0].claveBienvenida]);
  assert.deepEqual([soloBienvenida.nada, soloBienvenida.bienvenidas.length, soloBienvenida.tareas.length], [true, 1, 0]);
});

const nuevo = anotar(todo.ids.split(","));
const aviso = (nodos = {}, que = nuevo, extra = {}) =>
  correr("armar-aviso.js", { nodos: { "Qué anotar": items(que), "Datos de la configuración": items({ ...config, ...extra }), ...nodos } })[0].json;
prueba("aviso: ingresos, egresos y ausencias con sus pasos", () => {
  const a = aviso({ "Anotar en pendientes": items({}) });
  assert.equal(a.asunto, "Tu equipo: 2 ingresos, 1 egreso, 2 ausencias");
  assert.match(a.texto, new RegExp(`Ingresos:\\n- Carla Nueva \\(Atención al cliente\\) empieza el ${dmy(dia(3))} \\(en 3 días\\)\\.\\n  · Preparar su lugar de trabajo \\(Juan\\)\\n  · Crearle el mail y los usuarios\\n  · Explicarle horarios y tareas\\n- Pedro Sin Mail \\(Reparto\\) empezó el ${dmy(dia(-2))} \\(hace 2 días\\)\\.`));
  assert.match(a.texto, new RegExp(`Egresos:\\n- Juan Pérez \\(Depósito\\): su último día es el ${dmy(dia(5))} \\(en 5 días\\)\\.\\n  · Pedirle las llaves`));
  assert.match(a.texto, new RegExp(`Ausencias:\\n- Ana López: vacaciones del ${dmy(dia(2))} al ${dmy(dia(9))} \\(8 días\\)\\. Tiene 1 tarea para esos días \\(conviene reasignarla\\):\\n  · Llamar a Marta`));
  assert.match(a.texto, new RegExp(`- Juan: trámite el ${dmy(dia(0))}\\.`));
  assert.match(a.texto, /Anotamos 8 tareas en tu planilla de pendientes\.\n\nPanadería Sol$/);
  assert.equal(a.claves.split(",").length, 5);
  assert.deepEqual([a.tareasAnotadas, a.tareasFallaron], [8, false]);
  // Si las tareas fallaron, los pasos igual van en el mail.
  const fallo = aviso({ "Las tareas fallaron": items({ tareasFallaron: true }) });
  assert.match(fallo.texto, /No pudimos anotar los pasos en tu planilla de pendientes/);
  assert.equal(fallo.tareasFallaron, true);
  // Sin planilla de pendientes.
  assert.match(aviso({}, nuevo, { pendientes: "" }).texto, /Si elegís tu planilla de pendientes en la configuración/);
  assert.deepEqual(aviso({}, anotar([])), { nada: true, claves: "" });
});

prueba("bienvenida: para quien entra y tiene mail", () => {
  const b = correr("bienvenidas.js", { nodos: { "Qué anotar": items(nuevo), "Datos de la configuración": items(config) } }).map((x) => x.json);
  assert.equal(b.length, 1);
  assert.equal(b[0].para, "carla@empresa.com");
  assert.equal(b[0].asunto, "Te damos la bienvenida a Panadería Sol");
  assert.equal(b[0].texto, `Hola Carla:\n\nTe esperamos el ${dmy(dia(3))} para empezar en Atención al cliente.\n\nPanadería Sol`);
  const sin = correr("bienvenidas.js", { nodos: { "Qué anotar": items(nuevo), "Datos de la configuración": items({ ...config, bienvenida: "" }) } });
  assert.deepEqual(sin.map((x) => x.json), [{ nada: true }]);
});

prueba("detalle: qué se avisó y qué falló", () => {
  const a = aviso({ "Anotar en pendientes": items({}) });
  const detalle = (nodos) => correr("armar-detalle.js", { nodos: { "Qué pasa": items(todo), "Qué anotar": items(nuevo), ...nodos } })[0].json;
  const bien = detalle({
    "Armar el aviso": items(a), Avisarte: items({ id: 1 }),
    Bienvenidas: items({ clave: "bienvenida-1", nombre: "Carla Nueva" }), "Mandar las bienvenidas": items({ id: 2 }),
  });
  assert.equal(bien.resultado, "ok");
  assert.equal(bien.detalle, "Te avisamos los ingresos de Carla Nueva y Pedro Sin Mail, el egreso de Juan Pérez y las ausencias de Ana López y Juan. Anotamos 8 tareas en tu planilla de pendientes. Le mandamos la bienvenida a Carla Nueva.");
  assert.equal(bien.claves.split(",").length, 6);
  const mal = detalle({ "Armar el aviso": items(a), Avisarte: items({ error: {} }), Bienvenidas: items({ clave: "b1", nombre: "Carla" }), "Mandar las bienvenidas": items({ error: {} }) });
  assert.deepEqual([mal.resultado, mal.claves], ["error", ""]);
  const nada = correr("armar-detalle.js", { nodos: { "Qué pasa": items(todo) } })[0].json;
  assert.deepEqual(nada, { resultado: "ok", detalle: "Revisamos tu equipo (7 personas): sin novedades.", claves: "" });
});

terminar();
