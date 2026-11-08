// Prueba el código de los nodos Code con una planilla de pedidos simulada.
//   node n8n/fuentes/pedidos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  avisarCliente: "si",
  datosRetiro: "Av. Siempreviva 742, de 9 a 18",
  diasDemora: 3,
  hora: 0, // la hoja del día ya toca
  destinatarios: "yo@empresa.com",
  empresa: "Muebles Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const HOJA = "'Pedidos'";
const TITULOS = ["N°", "Fecha", "Cliente", "Mail", "Detalle", "Estado", "Link de seguimiento", "Último aviso", "Último cambio"];
const celdas = (data) => Object.fromEntries(data.map((d) => [d.range, d.values[0][0]]));
const base = (cambios = {}) => ({ "Datos de la configuración": items({ ...config, ...cambios }), "Elegir la pestaña": items({ hoja: HOJA }) });
const planear = (filas, cambios = {}) =>
  correr("que-hacer.js", { nodos: { ...base(cambios), "Leer los pedidos": items({ values: filas }) } })[0].json;

const PLANILLA = [
  TITULOS,
  ["7", dia(-2), "Ana López", "ana@ejemplo.com", "2 x Silla de roble", "Enviado", "https://seguimiento.ejemplo/123", "En preparación", dia(-1)],
  ["", "", "Juan Pérez", "JUAN@ejemplo.com", "1 x Mesa de roble\n2 x Silla de roble", "", "", "", ""],
  ["8", dia(-1), "Rosa", "rosa@ejemplo.com", "Lustre", "Cancelado", "", "Nuevo", dia(-1)],
  ["9", dia(-3), "Leo", "leo@ejemplo.com", "Mesa", "Entregado", "", "Entregado", dia(-1)],
  ["10", dia(-1), "Sin mail", "", "Mesa", "Listo", "", "En preparación", dia(-1)],
  ["11", dia(-9), "Demorado", "d@ejemplo.com", "Mesa", "Enviado", "", "Enviado", dia(-5)],
  ["12", dia(-40), "Viejo", "v@ejemplo.com", "Mesa", "Entregado", "", "Enviado", dia(-35)],
  ["13", dia(-1), "Raro", "r@ejemplo.com", "Mesa", "En el depósito", "", "", ""],
  ["14", dia(-2), "Falló", "f@ejemplo.com", "Mesa", "No entregado", "", "Enviado", dia(-1)],
  ["15", dia(-1), "Prepara", "p@ejemplo.com", "3 x Silla de roble", "En preparación", "", "En preparación", dia(-1)],
];

prueba("primera vez: anota los estados sin avisar a nadie", () => {
  const plan = planear([["Cliente", "Mail", "Detalle", "Estado"], ["Ana", "ana@ejemplo.com", "Mesa", "Enviado"], ["Juan", "j@ejemplo.com", "Silla", ""]]);
  assert.equal(plan.primeraVez, true);
  assert.equal(plan.avisos.length, 0);
  assert.deepEqual(plan.nuevas.map((n) => n.values[0][0]), ["N°", "Fecha", "Último aviso", "Último cambio"]);
  const c = celdas(plan.cambios);
  assert.deepEqual([c[`${HOJA}!E2`], c[`${HOJA}!F2`], c[`${HOJA}!G2`], c[`${HOJA}!H2`]], ["1", hoy, "Enviado", hoy]);
  assert.deepEqual([c[`${HOJA}!D3`], c[`${HOJA}!G3`]], ["Nuevo", "Nuevo"]);
  assert.throws(() => planear([["Cliente", "Estado"]]), /vz: A la planilla de pedidos le falta «Detalle»/);
});

prueba("cambios de estado: un aviso por cambio, y lo que no lleva aviso se anota", () => {
  const plan = planear(PLANILLA);
  assert.equal(plan.primeraVez, false);
  assert.deepEqual(plan.avisos.map((a) => [a.quien, a.estado, a.clave, a.para]), [
    ["N° 7 (Ana López)", "Enviado", "pedido-7-preparacion-enviado", "ana@ejemplo.com"],
    ["N° 16 (Juan Pérez)", "Nuevo", "pedido-16-inicio-nuevo", "juan@ejemplo.com"],
    ["N° 14 (Falló)", "No entregado", "pedido-14-enviado-fallido", "f@ejemplo.com"],
  ]);
  const [ana, juan, fallo] = plan.avisos;
  assert.equal(ana.asunto, "Tu pedido N° 7 está en camino");
  assert.match(ana.texto, /^Hola Ana:\n\nTu pedido N° 7 ya salió y está en camino\.\n\nSeguimiento del envío: https:\/\/seguimiento\.ejemplo\/123\n\n¡Gracias!\nMuebles Sur$/);
  assert.equal(juan.asunto, "Recibimos tu pedido N° 16");
  assert.match(juan.texto, /1 x Mesa de roble\n2 x Silla de roble/);
  assert.match(fallo.texto, /Respondé este mail para coordinar una nueva entrega/);
  const c = celdas(plan.cambios);
  // Juan: N° y «Nuevo»; Rosa (cancelado) y «Sin mail» (listo): se anotan sin avisar; el viejo también.
  assert.deepEqual([c[`${HOJA}!A3`], c[`${HOJA}!B3`], c[`${HOJA}!F3`]], ["16", hoy, "Nuevo"]);
  assert.deepEqual([c[`${HOJA}!H4`], c[`${HOJA}!I4`]], ["Cancelado", hoy]);
  assert.equal(c[`${HOJA}!H6`], "Listo");
  assert.equal(c[`${HOJA}!H8`], "Entregado");
  // Los avisos no se anotan hasta que salen; Leo (sin cambios) no se toca.
  assert.equal(c[`${HOJA}!H2`], undefined);
  assert.equal(c[`${HOJA}!H5`], undefined);
  assert.deepEqual(plan.desconocidos, ["En el depósito"]);
  // Sin «Recibimos tu pedido»: el nuevo se anota sin avisar. Sin avisos al cliente: ninguno.
  assert.deepEqual(planear(PLANILLA, { avisarCliente: "sinRecibido" }).avisos.map((a) => a.estado), ["Enviado", "No entregado"]);
  assert.equal(planear(PLANILLA, { avisarCliente: "" }).avisos.length, 0);
});

prueba("la hoja del día: qué preparar, cuánto de cada cosa, demoras y entregas fallidas", () => {
  const { resumen, ids, avisos } = planear(PLANILLA);
  assert.equal(resumen.clave, `preparacion-${hoy.replace(/-/g, "_")}`);
  assert.equal(resumen.para, "yo@empresa.com");
  assert.equal(resumen.asunto, "Pedidos de hoy: 2 pedidos para preparar, 1 envío demorado, 1 entrega fallida");
  assert.match(resumen.texto, /• N° 16 — Juan Pérez: 1 x Mesa de roble, 2 x Silla de roble\n• N° 15 — Prepara: 3 x Silla de roble/);
  assert.match(resumen.texto, /En total:\n• 5 x Silla de roble\n• 1 x Mesa de roble/);
  assert.match(resumen.texto, /Envíos que tardan más de 3 días:\n• N° 11 \(Demorado\): enviado hace 5 días/);
  assert.match(resumen.texto, /Entregas que fallaron \(coordiná una nueva\):\n• N° 14 \(Falló\)/);
  assert.match(resumen.texto, /Estados que no conocemos \(no avisamos nada\): «En el depósito»/);
  assert.equal(ids, [...avisos.map((a) => a.clave), resumen.clave].join(","));
  // Antes de la hora elegida, no hay hoja.
  assert.equal(planear(PLANILLA, { hora: 24 }).resumen, null);
});

prueba("con la planilla de ventas de Mercado Pago: las ventas viejas sin estado no son pedidos", () => {
  const ventas = [
    ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago", "N° de operación", "Mail", "Estado", "Último aviso", "Último cambio"],
    [dia(-30), "Vieja", "Venta de octubre", 1000, "Efectivo", "", "", "", "", ""],
    [`${dia(-1)} 15:30`, "Martín", "Pedido online", 24300, "Mercado Pago", "1234567890", "martin@ejemplo.com", "", "", ""],
  ];
  const plan = planear(ventas);
  assert.deepEqual(plan.avisos.map((a) => [a.quien, a.estado]), [["N° 1 (Martín)", "Nuevo"]]);
  const c = celdas(plan.cambios);
  assert.equal(Object.keys(c).some((k) => /!\w+2$/.test(k)), false, "la venta vieja no se toca");
  // «N° de operación» no se confunde con el N° del pedido: se agrega «N°» al final.
  assert.deepEqual(plan.nuevas.map((n) => n.values[0][0]), ["N°"]);
  assert.equal(c[`${HOJA}!K3`], "1");
});

const plan = planear(PLANILLA);
prueba("mails: solo los nuevos; a la planilla, solo los que salieron", () => {
  const nodos = { "Qué hacer": items(plan) };
  const mails = correr("un-mail-por-aviso.js", { entrada: items({ nuevas: [plan.avisos[0].clave, plan.resumen.clave] }), nodos }).map((i) => i.json);
  assert.deepEqual(mails.map((m) => m.clave), [plan.avisos[0].clave, plan.resumen.clave]);
  assert.deepEqual(correr("un-mail-por-aviso.js", { entrada: items({ nuevas: [] }), nodos })[0].json, { nada: true });

  // Ana salió, Juan falló, Falló ya había salido en otra vuelta (su clave no es nueva).
  const nuevas = [plan.avisos[0].clave, plan.avisos[1].clave, plan.resumen.clave];
  const mandados = correr("un-mail-por-aviso.js", { entrada: items({ nuevas }), nodos });
  const resultado = correr("resultado-envios.js", {
    nodos: { "Mandar los mails": items({ id: "m1" }, { error: { message: "x" } }, { id: "m3" }), "Un mail por aviso": mandados },
  })[0].json;
  assert.deepEqual(resultado.claves, `${plan.avisos[0].clave},${plan.resumen.clave}`);
  const j = correr("juntar-cambios.js", {
    nodos: { "Qué hacer": items(plan), "Resultado de los envíos": items(resultado), "Filtrar los ya avisados": items({ nuevas }) },
  })[0].json;
  const c = celdas(j.cuerpo.data);
  assert.deepEqual([c[`${HOJA}!H2`], c[`${HOJA}!I2`]], ["Enviado", hoy]);
  assert.equal(c[`${HOJA}!H3`], undefined); // falló: se reintenta
  assert.equal(c[`${HOJA}!H10`], "No entregado"); // ya había salido
  assert.equal(c[`${HOJA}!F3`], "Nuevo"); // los cambios de siempre
});

prueba("armar el detalle", () => {
  const detalle = (r, aMano = false, p = plan) =>
    correr("armar-detalle.js", {
      nodos: { "Qué hacer": items(p), "Resultado de los envíos": items(r), ...(aMano ? { "Ejecutar ahora": items({}) } : {}) },
    })[0].json;
  const d = detalle({
    enviados: [{ quien: "N° 7 (Ana López)", estado: "Enviado", clave: "a" }, { ...plan.resumen, quien: "vos", estado: "resumen" }],
    fallidos: [],
    claves: "a,b",
  });
  assert.equal(
    d.detalle,
    "Avisamos a los clientes: N° 7 (Ana López) → Enviado. Te mandamos la hoja del día: 2 pedidos para preparar, 1 envío demorado y 1 entrega fallida.",
  );
  assert.deepEqual([d.registrar, d.claves, d.resultado], [true, "a,b", "ok"]);
  const nada = { enviados: [], fallidos: [], claves: "" };
  assert.equal(detalle(nada).registrar, false);
  assert.equal(detalle(nada, true).detalle, "No hubo cambios de estado para avisar.");
  assert.match(detalle(nada, false, { ...plan, primeraVez: true }).detalle, /^Primera vuelta: anotamos el estado de cada pedido sin avisar a nadie/);
});

terminar();
