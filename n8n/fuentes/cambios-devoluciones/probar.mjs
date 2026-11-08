// Prueba el código de los nodos Code con una planilla de cambios y devoluciones simulada.
//   node n8n/fuentes/cambios-devoluciones/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  avisarCliente: "si",
  avisarmeNuevas: "si",
  instrucciones: "Traelo al local con la factura, de 9 a 18.",
  diasCambio: 30,
  diasDevolucion: 10,
  diasGarantia: 180,
  diasRespuesta: 3,
  hora: 0,
  destinatarios: "yo@empresa.com",
  empresa: "Muebles Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const HOJA = "'Cambios'";
const celdas = (data) => Object.fromEntries(data.map((d) => [d.range, d.values[0][0]]));
const base = (cambios = {}) => ({ "Datos de la configuración": items({ ...config, ...cambios }), "Elegir la pestaña": items({ hoja: HOJA }) });
const planear = (filas, cambios = {}) =>
  correr("que-hacer.js", { nodos: { ...base(cambios), "Leer las solicitudes": items({ values: filas }) } })[0].json;

// Como la llena un Formulario de Google, más las columnas de la empresa.
const TITULOS = [
  "Marca temporal", "Nombre y apellido", "Dirección de correo electrónico", "Producto", "Fecha de compra", "Tipo", "Motivo",
  "N°", "Estado", "Respuesta", "Último aviso", "Último cambio",
];
const PLANILLA = [
  TITULOS,
  // Nueva por el formulario, en plazo: aviso al cliente y a vos.
  [`${hoy} 10:15:00`, "Ana López", "ana@ejemplo.com", "Silla de roble", dia(-5), "Cambio", "Vino rayada", "", "", "", "", ""],
  // Nueva, devolución fuera de plazo (20 días con un plazo de 10).
  [dia(0), "Juan Pérez", "juan@ejemplo.com", "Mesa", dia(-20), "Devolución", "No me gustó", "", "", "", "", ""],
  // Aprobada (antes estaba en revisión): aviso con la respuesta y las instrucciones.
  [dia(-4), "Rosa", "rosa@ejemplo.com", "Lámpara", dia(-30), "Garantía", "No prende", "3", "Aprobado", "Te la cambiamos por una nueva.", "En revisión", dia(-1)],
  // Espera respuesta hace 5 días (con 3 de plazo): va al recordatorio.
  [dia(-6), "Leo", "leo@ejemplo.com", "Silla", dia(-10), "Cambio", "Talle", "4", "Pedido", "", "Pedido", dia(-5)],
  // Vieja y sin estado: no se toca.
  [dia(-40), "Vieja", "v@ejemplo.com", "Silla", dia(-60), "Cambio", "", "", "", "", "", ""],
];

prueba("solicitudes nuevas: N°, «Pedido», aviso al cliente y a vos con el control del plazo", () => {
  const plan = planear(PLANILLA);
  assert.deepEqual(plan.avisos.map((a) => [a.quien, a.estado, a.clave]), [
    ["N° 5 (Ana López)", "Pedido", "cambio-5-inicio-pedido"],
    ["N° 6 (Juan Pérez)", "Pedido", "cambio-6-inicio-pedido"],
    ["N° 3 (Rosa)", "Aprobado", "cambio-3-revision-aprobado"],
  ]);
  const [ana, , rosa] = plan.avisos;
  assert.equal(ana.asunto, "Recibimos tu pedido de cambio (Silla de roble)");
  assert.match(ana.texto, /^Hola Ana:\n\nRecibimos tu pedido de cambio \(Silla de roble\) N° 5\. Lo revisamos y te respondemos\./);
  assert.equal(rosa.asunto, "Aprobamos tu pedido de garantía (Lámpara)");
  assert.match(rosa.texto, /Aprobamos tu pedido de garantía \(Lámpara\) N° 3\.\n\nTe la cambiamos por una nueva\.\n\nCómo seguimos: Traelo al local con la factura, de 9 a 18\./);
  const c = celdas(plan.cambios);
  assert.deepEqual([c[`${HOJA}!H2`], c[`${HOJA}!I2`], c[`${HOJA}!H3`]], ["5", "Pedido", "6"]);
  assert.equal(Object.keys(c).some((k) => /!\w+6$/.test(k)), false, "la vieja sin estado no se toca");

  assert.deepEqual(plan.extras.map((e) => [e.clave, e.asunto, e.para]), [
    ["solicitud-5", "Pedido de cambio o devolución N° 5", "yo@empresa.com"],
    ["solicitud-6", "Pedido de cambio o devolución N° 6 (fuera de plazo)", "yo@empresa.com"],
  ]);
  assert.match(plan.extras[0].texto, /• N° 5 \(Ana López\): Cambio de Silla de roble, comprado el \d\d\/\d\d\/\d{4}\. Motivo: Vino rayada \(ana@ejemplo\.com\)/);
  assert.match(plan.extras[1].texto, /⚠ fuera de plazo: compró hace 20 días y el plazo de devolución es de 10 días/);
  assert.match(plan.extras[1].texto, /decidís vos \(no rechazamos nada solos\)/);
  assert.equal(planear(PLANILLA, { avisarmeNuevas: "" }).extras.length, 0);
});

prueba("recordatorio del día y la primera vez", () => {
  const plan = planear(PLANILLA);
  assert.equal(plan.resumen.asunto, "1 pedido de cambio espera tu respuesta");
  assert.match(plan.resumen.texto, /• N° 4 \(Leo\): pedido hace 5 días/);
  assert.equal(plan.ids, [...plan.avisos.map((a) => a.clave), "solicitud-5", "solicitud-6", plan.resumen.clave].join(","));
  assert.equal(planear(PLANILLA, { hora: 24 }).resumen, null);

  // Sin «Último aviso»: anota todo sin avisar a nadie (ni a vos).
  const primera = planear([TITULOS.slice(0, 10), PLANILLA[1].slice(0, 10), PLANILLA[3].slice(0, 10)]);
  assert.equal(primera.primeraVez, true);
  assert.deepEqual([primera.avisos.length, primera.extras.length], [0, 0]);
  assert.deepEqual(primera.nuevas.map((n) => n.values[0][0]), ["Último aviso", "Último cambio"]);
  assert.throws(() => planear([["Cliente", "Estado"]]), /vz: A la planilla de cambios y devoluciones le falta «Producto»/);
});

prueba("rechazado y resuelto con la respuesta; sin mail del cliente, solo se anota", () => {
  const filas = [
    TITULOS,
    [dia(-3), "Ana", "ana@ejemplo.com", "Silla", dia(-5), "Devolución", "", "7", "Rechazado", "Ya pasaron los 10 días.", "Pedido", dia(-2)],
    [dia(-3), "Juan", "", "Mesa", dia(-5), "Cambio", "", "8", "Resuelto", "", "Aprobado", dia(-2)],
  ];
  const plan = planear(filas);
  assert.deepEqual(plan.avisos.map((a) => a.asunto), ["Sobre tu pedido de devolución (Silla)"]);
  assert.match(plan.avisos[0].texto, /esta vez no podemos aceptarlo\.\n\nYa pasaron los 10 días\.\n\nSi querés que lo hablemos/);
  assert.equal(celdas(plan.cambios)[`${HOJA}!K3`], "Resuelto");
});

prueba("el armado de mails de pedidos (compartido) incluye los avisos para vos", () => {
  const plan = planear(PLANILLA);
  const nodos = { "Qué hacer": items(plan) };
  const mails = correr("../pedidos/un-mail-por-aviso.js", { entrada: items({ nuevas: ["solicitud-6", plan.avisos[2].clave] }), nodos }).map((i) => i.json);
  assert.deepEqual(mails.map((m) => m.clave), [plan.avisos[2].clave, "solicitud-6"]);
  const resultado = { enviados: mails, fallidos: [], claves: mails.map((m) => m.clave).join(",") };
  const j = correr("../pedidos/juntar-cambios.js", {
    nodos: { "Qué hacer": items(plan), "Resultado de los envíos": items(resultado), "Filtrar los ya avisados": items({ nuevas: ["solicitud-6", plan.avisos[2].clave] }) },
  })[0].json;
  const c = celdas(j.cuerpo.data);
  assert.equal(c[`${HOJA}!K4`], "Aprobado"); // Rosa: salió
  assert.equal(c[`${HOJA}!K2`], "Pedido"); // Ana: su clave no era nueva (ya había salido en otra vuelta): se anota
  assert.equal(c[`${HOJA}!K3`], "Pedido"); // Juan: ídem
});

prueba("armar el detalle", () => {
  const plan = planear(PLANILLA);
  const d = correr("armar-detalle.js", {
    nodos: {
      "Qué hacer": items(plan),
      "Resultado de los envíos": items({
        enviados: [plan.extras[1], plan.avisos[2], { ...plan.resumen, quien: "vos", estado: "resumen" }],
        fallidos: [],
        claves: "x",
      }),
    },
  })[0].json;
  assert.equal(d.detalle, "Llegó el pedido N° 6: te avisamos. Avisamos a los clientes: N° 3 (Rosa) → Aprobado. Te recordamos 1 pedido que espera respuesta.");
  assert.equal(d.registrar, true);
});

terminar();
