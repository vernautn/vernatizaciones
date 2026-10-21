// Prueba el código de los nodos Code con una planilla de facturas simulada.
//   node n8n/fuentes/recordatorio-cobros/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  diasAntes: 3,
  diasDespues: 5,
  texto: "Hola {cliente}: la factura {numero} por {monto} vence el {vencimiento}.",
  textoVencida: "Hola {cliente}: la factura {numero} por {monto} venció el {vencimiento}.",
  emailDuenio: "yo@empresa.com",
  empresa: "Ferretería Norte",
};

// Fechas relativas a hoy (en Argentina), como número de serie de Sheets o como texto.
const ZONA = "America/Argentina/Buenos_Aires";
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const serial = (iso) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000;
const dmy = (iso) => iso.split("-").reverse().join("/");

const planilla = (ultimaColumna = true) => ({
  values: [
    ["Número", "Cliente", "Mail del cliente", "Monto", "Vencimiento", "Estado", ...(ultimaColumna ? ["Último recordatorio"] : [])],
    ["0001-120", "Panadería San Martín", "pagos@panaderia.com", 45000, serial(dia(3)), "Pendiente"], // antes (fila 2)
    ["0001-118", "Estudio Ríos", "admin@rios.com", 120000, serial(dia(-2)), "Pendiente"], // vencida pero dentro del plazo
    ["0001-115", "Ferretería El Tornillo", "tornillo@ejemplo.com", 32500.5, dmy(dia(-7)), "Pendiente", `${dia(-10)} · antes del vencimiento`], // vencida (fila 4)
    ["0001-110", "Café del Centro", "cafe@ejemplo.com", 28000, serial(dia(-30)), "Pagada"], // pagada
    ["0001-109", "Kiosco Sin Mail", "", 5000, serial(dia(-6)), ""], // vencida sin mail (fila 6)
    ["0001-108", "Ya Avisado", "ya@ejemplo.com", 9000, serial(dia(-40)), "Pendiente", `${dia(-30)} · vencida`], // ya se avisó
    ["0001-107", "Lejos", "lejos@ejemplo.com", 1000, serial(dia(20)), "Pendiente"], // falta mucho
    ["", "", "", "", "", ""], // vacía
    ["0001-106", "Sin Fecha", "x@y.com", 1000, "", "Pendiente"], // sin vencimiento
  ],
});
const nodos = {
  "Datos de la configuración": items(config),
  "Elegir la pestaña": items({ hoja: "'Facturas'" }),
};
const planear = (datos = planilla()) => correr("que-recordar.js", { entrada: items(datos), nodos })[0].json;

prueba("qué recordar: antes, vencida, sin mail y lo que ya se avisó", () => {
  const plan = planear();
  assert.equal(plan.revisadas, 6);
  assert.deepEqual(plan.recordatorios.map((r) => [r.tipo, r.cliente, r.celda]), [
    ["antes", "Panadería San Martín", "'Facturas'!G2"],
    ["vencida", "Ferretería El Tornillo", "'Facturas'!G4"],
  ]);
  const [antes, vencida] = plan.recordatorios;
  assert.equal(antes.para, "pagos@panaderia.com");
  assert.equal(antes.asunto, `Recordatorio: la factura 0001-120 vence el ${dmy(dia(3))}`);
  assert.equal(antes.texto, `Hola Panadería San Martín: la factura 0001-120 por $ 45.000 vence el ${dmy(dia(3))}.`);
  assert.equal(antes.marca, `${hoy} · antes del vencimiento`);
  assert.equal(vencida.texto, `Hola Ferretería El Tornillo: la factura 0001-115 por $ 32.500,50 venció el ${dmy(dia(-7))}.`);
  assert.deepEqual(plan.impagas.map((f) => [f.cliente, f.diasVencida, f.conMail]), [
    ["Ferretería El Tornillo", 7, true],
    ["Kiosco Sin Mail", 6, false],
  ]);
  assert.deepEqual(plan.anotar, [{ range: "'Facturas'!G6", values: [[`${hoy} · vencida (sin mail del cliente)`]] }]);
  assert.equal(plan.sinMail, 1);
  assert.equal(plan.encabezadoUltimo, null);
});
prueba("qué recordar: sin columna «Último recordatorio» la agrega", () => {
  const plan = planear(planilla(false));
  assert.deepEqual(plan.encabezadoUltimo, { range: "'Facturas'!G1", values: [["Último recordatorio"]] });
  // Sin esa columna, la del Tornillo no tiene anotado el recordatorio previo: igual va el de vencida.
  assert.deepEqual(plan.recordatorios.map((r) => r.tipo), ["antes", "vencida"]);
});
prueba("qué recordar: sin columna «Vencimiento» avisa", () => {
  assert.throws(() => planear({ values: [["Cliente", "Monto"], ["X", 1]] }), /^Error: vz: .*«Vencimiento»/);
});
prueba("qué recordar: planilla vacía no recuerda nada", () => {
  const plan = planear({ values: [["Número", "Vencimiento"]] });
  assert.deepEqual([plan.revisadas, plan.recordatorios.length, plan.impagas.length], [0, 0, 0]);
});

const plan = planear();
prueba("un mail por recordatorio", () => {
  assert.deepEqual(correr("un-mail-por-recordatorio.js", { entrada: items(plan) }).map((x) => x.json.cliente), ["Panadería San Martín", "Ferretería El Tornillo"]);
});
prueba("resultado de los envíos", () => {
  const [{ json }] = correr("resultado-envios.js", {
    entrada: items({ id: "M1", labelIds: ["SENT"] }, { error: { message: "Invalid To header" } }),
    nodos: { "Un mail por recordatorio": plan.recordatorios.map((r) => ({ json: r })) },
  });
  assert.deepEqual([json.enviados.map((r) => r.cliente), json.fallidos.map((r) => r.cliente)], [["Panadería San Martín"], ["Ferretería El Tornillo"]]);
});
prueba("anotar y avisar: anota solo lo que salió y arma el aviso", () => {
  const [{ json }] = correr("anotar-y-avisar.js", {
    nodos: {
      "Qué recordar": items(plan),
      "Resultado de los envíos": items({ enviados: [plan.recordatorios[0]], fallidos: [plan.recordatorios[1]] }),
    },
  });
  assert.equal(json.hayQueAnotar, true);
  assert.deepEqual(json.cuerpo.data, [
    { range: "'Facturas'!G2", values: [[`${hoy} · antes del vencimiento`]] },
    { range: "'Facturas'!G6", values: [[`${hoy} · vencida (sin mail del cliente)`]] },
  ]);
  assert.deepEqual([json.impagas, json.enviados, json.fallidos], [2, 1, 1]);
  assert.equal(json.avisoAsunto, "2 facturas vencidas siguen sin pagar");
  assert.match(json.avisoTexto, /• Ferretería El Tornillo — factura 0001-115 — \$ 32\.500,50 — venció el .* \(hace 7 días\)/);
  assert.match(json.avisoTexto, /Kiosco Sin Mail .* no tiene mail en la planilla/);
});
prueba("anotar y avisar: sin recordatorios para mandar", () => {
  const vacio = { revisadas: 2, sinMail: 0, recordatorios: [], impagas: [], anotar: [], encabezadoUltimo: null };
  const [{ json }] = correr("anotar-y-avisar.js", { nodos: { "Qué recordar": items(vacio) } });
  assert.deepEqual([json.hayQueAnotar, json.impagas, json.enviados], [false, 0, 0]);
});
prueba("detalle para el Historial", () => {
  const detalle = (planX, resultado) =>
    correr("armar-detalle.js", { nodos: { "Qué recordar": items(planX), "Anotar y avisar": items(resultado) } })[0].json;
  assert.deepEqual(detalle({ revisadas: 3, sinMail: 0 }, { enviados: 2, fallidos: 0, impagas: 1 }), {
    resultado: "ok",
    detalle: "3 facturas sin pagar revisadas. 2 recordatorios enviados y te avisamos de 1 factura impaga.",
  });
  assert.deepEqual(detalle({ revisadas: 1, sinMail: 0 }, { enviados: 0, fallidos: 0, impagas: 0 }), {
    resultado: "ok",
    detalle: "1 factura sin pagar revisada: hoy no había que recordar nada.",
  });
  const conFallas = detalle({ revisadas: 6, sinMail: 1 }, { enviados: 1, fallidos: 1, impagas: 2 });
  assert.equal(conFallas.resultado, "error");
  assert.match(conFallas.detalle, /No pudimos mandar 1 recordatorio: mañana lo volvemos a intentar\. 1 factura no tiene el mail del cliente/);
});

terminar();
