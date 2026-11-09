// Prueba el código de los nodos Code con una planilla de reclamos simulada.
//   node n8n/fuentes/reclamos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  traerMensajes: "si",
  contactos: "",
  contactosGid: "",
  avisarCliente: "si",
  diasRespuesta: 2,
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
const HOJA = "'Reclamos'";
const celdas = (data) => Object.fromEntries(data.map((d) => [d.range, d.values[0][0]]));
const TITULOS = ["N°", "Fecha", "Cliente", "Mail", "Teléfono", "Canal", "Detalle", "Estado", "Respuesta", "Último aviso", "Último cambio"];
const nodosBase = (cambios = {}, extra = {}) => ({
  "Datos de la configuración": items({ ...config, ...cambios }),
  "Elegir la pestaña": items({ hoja: HOJA }),
  ...extra,
});
const planear = (filas, cambios = {}, extra = {}) =>
  correr("que-hacer.js", { nodos: { ...nodosBase(cambios, extra), "Leer los reclamos": items({ values: filas }) } })[0].json;

prueba("elegir la pestaña: la del link, la que se llama Reclamos o la primera", () => {
  const hojas = { sheets: [{ properties: { sheetId: 0, title: "Ventas" } }, { properties: { sheetId: 9, title: "Reclamos 2026" } }] };
  const elegir = (gid) => correr("elegir-pestania.js", { entrada: items(hojas), nodos: { "Datos de la configuración": items({ ...config, gid }) } })[0].json;
  assert.equal(elegir("").hoja, "'Reclamos 2026'");
  assert.equal(elegir("0").hoja, "'Ventas'");
});

prueba("planilla vacía: se agregan las columnas y los reclamos nuevos de WhatsApp (sin avisar a nadie)", () => {
  const plan = planear([], {}, {
    "Reclamos por mensajes": items({
      reclamos: [{ id: "5f0c-11", canal: "whatsapp", contacto: "5491155550000", nombre: "Laura", texto: "Llegó rayada  la mesa", fecha: `${hoy}T13:00:00.000Z` }],
    }),
  });
  assert.equal(plan.primeraVez, true);
  assert.deepEqual(plan.nuevas.map((n) => n.values[0][0]), TITULOS);
  assert.equal(plan.nuevos.length, 1);
  assert.deepEqual(plan.nuevos[0], {
    clave: "reclamo-msj-5f0c_11",
    origen: "WhatsApp",
    valores: { fecha: hoy, cliente: "Laura", mail: "", telefono: "'+5491155550000", canal: "WhatsApp", detalle: "Llegó rayada la mesa" },
  });
  assert.equal(plan.ids, "reclamo-msj-5f0c_11");
  assert.deepEqual([plan.ultimaFila, plan.ultimoN, plan.avisos.length, plan.resumen], [1, 0, 0, null]);
});

const PLANILLA = [
  TITULOS,
  ["1", dia(-5), "Rosa Díaz", "rosa@mail.com", "", "Formulario", "La silla vino floja", "En revisión", "", "Nuevo", dia(-5)],
  ["2", dia(-1), "Juan Paz", "juan@mail.com", "", "Mail", "Me cobraron dos veces", "Resuelto", "Te devolvimos el cobro repetido.", "En revisión", dia(-1)],
  ["", hoy, "Ana", "ana@mail.com", "", "", "No llegó el pedido", "", "", "", ""],
  ["4", dia(-3), "Sin mail", "", "", "", "Demora", "Archivado", "", "", ""],
];

prueba("estados: N° y «Nuevo» a las filas que no los tienen, avisos al cliente y estados desconocidos", () => {
  const plan = planear(PLANILLA);
  assert.equal(plan.primeraVez, false);
  assert.deepEqual(celdas(plan.cambios), { [`${HOJA}!A4`]: "5", [`${HOJA}!H4`]: "Nuevo" });
  assert.deepEqual(plan.avisos.map((a) => [a.quien, a.estado, a.clave, a.para]), [
    ["N° 1 (Rosa Díaz)", "En revisión", "reclamo-1-nuevo-revision", "rosa@mail.com"],
    ["N° 2 (Juan Paz)", "Resuelto", "reclamo-2-revision-resuelto", "juan@mail.com"],
    ["N° 5 (Ana)", "Nuevo", "reclamo-5-inicio-nuevo", "ana@mail.com"],
  ]);
  const resuelto = plan.avisos[1];
  assert.equal(resuelto.asunto, "Tu reclamo quedó resuelto (N° 2)");
  assert.match(resuelto.texto, /^Hola Juan:\n\nTu reclamo N° 2 quedó resuelto\.\n\nTe devolvimos el cobro repetido\.\n\nGracias por avisarnos/);
  assert.match(resuelto.texto, /Muebles Sur$/);
  assert.equal(plan.avisos[2].asunto, "Recibimos tu reclamo (N° 5)");
  // Resumen: los abiertos, del más viejo al más nuevo; ⚠ los que llevan 2 días o más.
  assert.equal(plan.resumen.asunto, "2 reclamos abiertos (1 fuera de plazo)");
  assert.match(plan.resumen.texto, /• N° 1 \(Rosa Díaz\): en revisión, hace 5 días ⚠ · Formulario — La silla vino floja\n• N° 5 \(Ana\): nuevo, hace 0 días — No llegó el pedido/);
  assert.match(plan.resumen.texto, /Estados que no conocemos \(no avisamos nada\): «Archivado»\./);
  assert.equal(plan.resumen.clave, `reclamos-${hoy.replace(/-/g, "_")}`);
  // Sin avisos al cliente: se anota el estado sin mandar nada.
  const sinAvisar = planear(PLANILLA, { avisarCliente: "" });
  assert.equal(sinAvisar.avisos.length, 0);
  assert.equal(celdas(sinAvisar.cambios)[`${HOJA}!J3`], "Resuelto");
  // Antes de la hora, no hay resumen.
  assert.equal(planear(PLANILLA, { hora: 24 }).resumen, null);
});

prueba("reclamos del formulario: los de la última semana con «Categoría» Reclamo, una sola vez cada uno", () => {
  const contactos = grilla({
    Contactos: [
      ["Fecha", "Nombre", "Email", "Teléfono", "Mensaje", "Categoría", "Prioridad"],
      [`${dia(-1)} 10:30`, "Carla Ruiz", "CARLA@mail.com", "291 555-0000", "El sillón tiene una mancha", "Reclamo", "Alta"],
      [`${dia(-2)} 09:00`, "Pedro", "pedro@mail.com", "", "Quiero un presupuesto", "Presupuesto", "Media"],
      [`${dia(-20)} 09:00`, "Viejo", "viejo@mail.com", "", "=HYPERLINK(\"x\")", "Reclamo", "Alta"],
      [`${dia(0)} 08:00`, "=Malicioso", "m@mail.com", "", "=HYPERLINK(\"x\")", "reclamo", "Alta"],
    ],
  });
  const plan = planear([TITULOS], { contactos: "P2", traerMensajes: "" }, { "Leer los contactos": items(contactos) });
  assert.equal(plan.problemaContactos, "");
  assert.deepEqual(plan.nuevos.map((n) => n.valores), [
    { fecha: dia(-1), cliente: "Carla Ruiz", mail: "carla@mail.com", telefono: "'291 555-0000", canal: "Formulario", detalle: "El sillón tiene una mancha" },
    { fecha: hoy, cliente: "'=Malicioso", mail: "m@mail.com", telefono: "", canal: "Formulario", detalle: "'=HYPERLINK(\"x\")" },
  ]);
  assert.match(plan.nuevos[0].clave, /^reclamo-form-[0-9a-f]{8}$/);
  assert.equal(planear([TITULOS], { contactos: "P2" }, { "Leer los contactos": items(contactos) }).nuevos[0].clave, plan.nuevos[0].clave, "la misma clave en cada vuelta");
  // Sin «Categoría» (no usa el análisis con IA) o si falla: se avisa en el Historial.
  const sinCategoria = planear([TITULOS], { contactos: "P2" }, { "Leer los contactos": items(grilla({ Hoja: [["Fecha", "Nombre"]] })) });
  assert.match(sinCategoria.problemaContactos, /no tiene la columna «Categoría»/);
  assert.equal(planear([TITULOS], { contactos: "P2" }, { "Leer los contactos": items({ error: { message: "404" } }) }).problemaContactos, "404");
});

prueba("juntar los cambios: avisos que salieron y reclamos nuevos al final, con N° seguidos", () => {
  const plan = planear(PLANILLA, {}, {
    "Reclamos por mensajes": items({
      reclamos: [
        { id: "m1", canal: "instagram", contacto: "1784", nombre: "", texto: "Pésima atención", fecha: `${hoy}T12:00:00Z` },
        { id: "m2", canal: "whatsapp", contacto: "549111", nombre: "Leo", texto: "No me responden", fecha: `${hoy}T12:30:00Z` },
      ],
    }),
  });
  assert.deepEqual([plan.ultimaFila, plan.ultimoN], [5, 5]);
  const juntar = (nuevas, enviados) =>
    correr("juntar-cambios.js", {
      nodos: {
        "Qué hacer": items(plan),
        "Filtrar los ya hechos": items({ nuevas }),
        "Resultado de los envíos": items({ enviados, fallidos: [], claves: enviados.map((e) => e.clave).join(",") }),
      },
    })[0].json;
  // m1 ya se había sumado en otra vuelta: solo va m2. El aviso a Juan salió; el de Rosa, no.
  const j = juntar(["reclamo-msj-m2", "reclamo-1-nuevo-revision", "reclamo-2-revision-resuelto"], [plan.avisos[1]]);
  const c = celdas(j.cuerpo.data);
  assert.equal(c[`${HOJA}!J3`], "Resuelto");
  assert.equal(c[`${HOJA}!J2`], undefined, "el aviso a Rosa no salió: se reintenta");
  assert.deepEqual(
    [c[`${HOJA}!A6`], c[`${HOJA}!C6`], c[`${HOJA}!E6`], c[`${HOJA}!F6`], c[`${HOJA}!G6`], c[`${HOJA}!H6`]],
    ["6", "Leo", "'+549111", "WhatsApp", "No me responden", "Nuevo"],
  );
  assert.equal(c[`${HOJA}!A7`], undefined);
  assert.deepEqual(j.agregados, [{ clave: "reclamo-msj-m2", numero: 6, origen: "WhatsApp" }]);

  const detalle = (anotar) =>
    correr("armar-detalle.js", {
      nodos: {
        "Qué hacer": items(plan),
        "Resultado de los envíos": items({ enviados: [plan.avisos[1]], fallidos: [], claves: plan.avisos[1].clave }),
        "Juntar los cambios": items(j),
        "Anotar en la planilla": items(anotar),
      },
    })[0].json;
  const ok = detalle({});
  assert.equal(ok.detalle, "Sumamos el reclamo N° 6 (por WhatsApp) a tu planilla. Avisamos a los clientes: N° 2 (Juan Paz) → Resuelto.");
  assert.equal(ok.claves, "reclamo-2-revision-resuelto,reclamo-msj-m2");
  // Si la planilla falla, el reclamo no se marca (se vuelve a sumar), pero el mail que salió sí.
  const fallo = detalle({ error: { message: "403" } });
  assert.equal(fallo.resultado, "error");
  assert.equal(fallo.claves, "reclamo-2-revision-resuelto");
  assert.match(fallo.detalle, /No pudimos anotarlo en la planilla \(403\)/);
});

terminar();
