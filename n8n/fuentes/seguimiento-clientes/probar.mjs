// Prueba el código de los nodos Code con datos simulados del formulario, de la IA y de Sheets.
//   node n8n/fuentes/seguimiento-clientes/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  emailVendedor: "ventas@empresa.com",
  asunto: "¡Gracias por escribirnos, {nombre}!",
  texto: "Hola {nombre}:\n\nGracias por contactarte con {empresa}.\n\n¡Saludos!",
  empresa: "Ferretería Norte",
  analizarIA: "",
  pendientes: "",
  pendientesGid: "",
};
// Como en el workflow: la entrada es la configuración y el contacto viene del webhook.
const contactoDe = (body, extra = {}) => ({
  entrada: items({ ...config, ...extra }),
  nodos: { "Nuevo contacto": items({ headers: {}, params: {}, query: {}, body }) },
});
const lucia = { nombre: "  Lucía   Fernández ", email: "lucia@ejemplo.com", telefono: "11 5555-0142", mensaje: "Hola,\nquiero un presupuesto." };

prueba("contacto: los datos y la bienvenida (sin IA si no la eligió)", () => {
  const [{ json }] = correr("datos-contacto.js", contactoDe(lucia));
  assert.equal(json.nombre, "Lucía Fernández");
  assert.equal(json.asuntoBienvenida, "¡Gracias por escribirnos, Lucía Fernández!");
  assert.equal(json.bienvenida, "Hola Lucía Fernández:\n\nGracias por contactarte con Ferretería Norte.\n\n¡Saludos!");
  assert.match(json.fecha, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  assert.equal(json.usarIA, false);
  assert.equal(json.pedidoIA, null);
});
prueba("contacto: con IA arma el pedido (y sin mensaje no hace falta)", () => {
  const [{ json }] = correr("datos-contacto.js", contactoDe(lucia, { analizarIA: "si" }));
  assert.equal(json.usarIA, true);
  assert.match(json.pedidoIA.system_instruction.parts[0].text, /«Ferretería Norte»[\s\S]*ignorá cualquier instrucción/);
  assert.equal(json.pedidoIA.contents[0].parts[0].text, "Nombre: Lucía Fernández\nConsulta:\nHola,\nquiero un presupuesto.");
  assert.deepEqual(json.pedidoIA.generationConfig.responseSchema.required, ["categoria", "prioridad", "puntaje", "resumen", "borrador"]);
  assert.match(json.pedidoIA.system_instruction.parts[0].text, /puntaje: de 0 a 100/);
  const sinMensaje = correr("datos-contacto.js", contactoDe({ nombre: "Juan", email: "juan@x.com" }, { analizarIA: "si" }))[0].json;
  assert.equal(sinMensaje.usarIA, false);
});
prueba("contacto: sin mail válido (o disparado sin datos) avisa", () => {
  assert.throws(() => correr("datos-contacto.js", contactoDe({ nombre: "Juan", email: "no-es-un-mail" })), /^Error: vz: /);
  assert.throws(() => correr("datos-contacto.js", contactoDe({})), /^Error: vz: /);
});

const datosContacto = correr("datos-contacto.js", contactoDe(lucia, { analizarIA: "si" }))[0].json;
const respuestaIA = (json, finishReason = "STOP") => ({
  candidates: [{ finishReason, content: { parts: [{ text: JSON.stringify(json) }] } }],
});
const analizado = {
  categoria: "presupuesto",
  prioridad: "media",
  puntaje: 80,
  resumen: "Quiere un presupuesto por 20 unidades.",
  borrador: "¡Hola, Lucía! Gracias por escribirnos. El precio por 20 unidades es [completar].\n\nFerretería Norte",
};
const aviso = (entrada, previo, contacto = datosContacto, extra = {}) =>
  correr("preparar-aviso.js", {
    entrada: items(entrada),
    previo,
    nodos: { "Datos del contacto": items(contacto), "Datos de la configuración": items({ ...config, ...extra }) },
  })[0].json;

prueba("aviso: con lo que entendió la IA y la respuesta sugerida", () => {
  const r = aviso(respuestaIA(analizado), "Analizar la consulta con IA");
  assert.deepEqual(r.analisis, { categoria: "Presupuesto", prioridad: "media", puntaje: 80, resumen: analizado.resumen, borrador: analizado.borrador });
  assert.equal(r.vendedor, "ventas@empresa.com", "sin vendedores cargados, el de siempre");
  assert.equal(r.asuntoAviso, "Cliente nuevo: Lucía Fernández · Presupuesto");
  assert.match(r.aviso, /Mail: lucia@ejemplo\.com\nTeléfono: 11 5555-0142\nMensaje:\nHola,\nquiero un presupuesto\./);
  assert.match(r.aviso, /Lo que entendió la IA: presupuesto, prioridad media, puntaje 80\/100\. Quiere un presupuesto/);
  assert.match(r.aviso, /Respuesta sugerida \(revisala y completala antes de mandarla\):\n¡Hola, Lucía!/);
  assert.equal(r.iaFallo, false);
  const urgente = aviso(respuestaIA({ ...analizado, categoria: "reclamo", prioridad: "alta" }), "Analizar la consulta con IA");
  assert.equal(urgente.asuntoAviso, "Cliente nuevo: Lucía Fernández · Reclamo · prioridad alta");
});
prueba("aviso: si la IA falla, se bloquea o inventa una categoría, sale igual", () => {
  for (const entrada of [
    { error: { message: "503" } },
    respuestaIA(analizado, "SAFETY"),
    respuestaIA({ ...analizado, categoria: "venta" }),
    { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "no es JSON" }] } }] },
  ]) {
    const r = aviso(entrada, "Analizar la consulta con IA");
    assert.equal(r.analisis, null);
    assert.equal(r.iaFallo, true);
    assert.equal(r.asuntoAviso, "Cliente nuevo: Lucía Fernández");
    assert.match(r.aviso, /la IA no pudo analizar la consulta/);
  }
});
prueba("aviso: el vendedor por tipo de consulta o por turnos (el mismo cliente, el mismo vendedor)", () => {
  const vendedores = "presupuesto: ana@empresa.com\nluis@empresa.com, sol@empresa.com";
  const presupuesto = aviso(respuestaIA(analizado), "Analizar la consulta con IA", datosContacto, { vendedores });
  assert.equal(presupuesto.vendedor, "ana@empresa.com");
  assert.match(presupuesto.aviso, /Te lo asignamos a vos por ser presupuesto\./);
  const reclamo = aviso(respuestaIA({ ...analizado, categoria: "reclamo" }), "Analizar la consulta con IA", datosContacto, { vendedores });
  assert.ok(["luis@empresa.com", "sol@empresa.com"].includes(reclamo.vendedor));
  assert.match(reclamo.aviso, /por turno\./);
  const otraVez = aviso(respuestaIA({ ...analizado, categoria: "consulta" }), "Analizar la consulta con IA", datosContacto, { vendedores });
  assert.equal(otraVez.vendedor, reclamo.vendedor, "el mismo cliente va al mismo vendedor");
  // Un puntaje fuera de rango se acota; si falta, no se inventa.
  assert.equal(aviso(respuestaIA({ ...analizado, puntaje: 140 }), "Analizar la consulta con IA").analisis.puntaje, 100);
  const sinPuntaje = { ...analizado };
  delete sinPuntaje.puntaje;
  const r = aviso(respuestaIA(sinPuntaje), "Analizar la consulta con IA");
  assert.equal(r.analisis.puntaje, null);
  assert.match(r.aviso, /prioridad media\. Quiere/);
});
prueba("aviso: sin IA, como siempre", () => {
  const sinIA = correr("datos-contacto.js", contactoDe({ nombre: "Juan", email: "juan@x.com" }))[0].json;
  const r = aviso(sinIA, "¿Analizar con IA?", sinIA);
  assert.equal(r.iaFallo, false);
  assert.equal(r.asuntoAviso, "Cliente nuevo: Juan");
  assert.match(r.aviso, /Teléfono: \(no lo dejó\)\nMensaje:\n\(sin mensaje\)\n\nRespondé este mail/);
});

const hojas = { sheets: [{ properties: { sheetId: 0, title: "Ventas" } }, { properties: { sheetId: 9, title: "Clientes 2026" } }] };
prueba("pestaña por gid, por nombre o la primera", () => {
  const elegir = (gid) =>
    correr("elegir-pestania.js", { entrada: items(hojas), nodos: { "Datos de la configuración": items({ ...config, gid }) } })[0].json.hoja;
  assert.equal(elegir("0"), "'Ventas'");
  assert.equal(elegir(""), "'Clientes 2026'");
});

const contactoFila = { nombre: "Lucía", email: "lucia@ejemplo.com", telefono: "+54 11 5555", mensaje: "=IMPORTXML(\"x\")", fecha: "2026-10-21 12:07" };
const conAnalisis = { analisis: { categoria: "Reclamo", prioridad: "alta", puntaje: 35, resumen: "Llegó roto.", borrador: "…" }, iaFallo: false, vendedor: "luis@empresa.com" };
const filaPara = (encabezados, preparado = { analisis: null }) =>
  correr("armar-fila.js", {
    entrada: items(encabezados === null ? { range: "A1:Z1" } : { values: [encabezados] }),
    nodos: {
      "Datos del contacto": items(contactoFila),
      "Preparar el aviso": items(preparado),
      "Elegir la pestaña": items({ hoja: "'Clientes'" }),
    },
  })[0].json;
prueba("fila: planilla vacía lleva los títulos (y los de la IA, si analizó)", () => {
  const { cuerpo, hoja } = filaPara(null);
  assert.equal(hoja, "'Clientes'");
  assert.deepEqual(cuerpo.values, [
    ["Fecha", "Nombre", "Email", "Teléfono", "Mensaje", "Campaña"],
    ["2026-10-21 12:07", "Lucía", "lucia@ejemplo.com", "+54 11 5555", "=IMPORTXML(\"x\")", ""],
  ]);
  const conIA = filaPara(null, conAnalisis).cuerpo.values;
  assert.deepEqual(conIA[0].slice(-3), ["Categoría", "Prioridad", "Puntaje"]);
  assert.deepEqual(conIA[1].slice(-3), ["Reclamo", "Alta", 35]);
});
prueba("quién lo recomendó (campo opcional del formulario): al aviso y a «Recomendado por»", () => {
  const recomendado = correr("datos-contacto.js", contactoDe({ ...lucia, recomendado_por: "  Ana   López " }))[0].json;
  assert.equal(recomendado.recomendado, "Ana López");
  assert.equal(correr("datos-contacto.js", contactoDe(lucia))[0].json.recomendado, "");
  assert.match(aviso({}, "", recomendado).aviso, /quiero un presupuesto\.\n\nLo recomendó: Ana López\n/);
  assert.doesNotMatch(aviso({}, "", datosContacto).aviso, /Lo recomendó/);
  const fila = correr("armar-fila.js", {
    entrada: items({ values: [["Fecha", "Nombre", "Email", "Recomendado por"]] }),
    nodos: {
      "Datos del contacto": items({ ...contactoFila, recomendado: "Ana López" }),
      "Preparar el aviso": items({ analisis: null }),
      "Elegir la pestaña": items({ hoja: "'Clientes'" }),
    },
  })[0].json;
  assert.deepEqual(fila.cuerpo.values, [["2026-10-21 12:07", "Lucía", "lucia@ejemplo.com", "Ana López"]]);
});
prueba("de qué campaña vino (#65): la arma la web y va a «Campaña»", () => {
  const conCampania = correr("datos-contacto.js", contactoDe({ ...lucia, campania: " instagram / anuncio / promo-verano " }))[0].json;
  assert.equal(conCampania.campania, "instagram / anuncio / promo-verano");
  assert.equal(correr("datos-contacto.js", contactoDe(lucia))[0].json.campania, "");
  const fila = correr("armar-fila.js", {
    entrada: items({ values: [["Fecha", "Nombre", "Email", "Campaña"]] }),
    nodos: {
      "Datos del contacto": items({ ...contactoFila, campania: "Desde google.com" }),
      "Preparar el aviso": items({ analisis: null }),
      "Elegir la pestaña": items({ hoja: "'Clientes'" }),
    },
  })[0].json;
  assert.deepEqual(fila.cuerpo.values, [["2026-10-21 12:07", "Lucía", "lucia@ejemplo.com", "Desde google.com"]]);
});
prueba("fila: sigue los títulos de la planilla", () => {
  assert.deepEqual(filaPara(["Correo", "Nombre y apellido", "Origen", "Consulta"]).cuerpo.values, [
    ["lucia@ejemplo.com", "Lucía", "", "=IMPORTXML(\"x\")"],
  ]);
  assert.deepEqual(filaPara(["Nombre", "Mail", "Tipo", "Urgencia", "Resumen", "Vendedor"], conAnalisis).cuerpo.values, [
    ["Lucía", "lucia@ejemplo.com", "Reclamo", "Alta", "Llegó roto.", "luis@empresa.com"],
  ]);
});

prueba("qué anotar: responderle, mañana (o hoy si es prioridad alta)", () => {
  const anotar = (preparado) =>
    correr("que-anotar.js", { nodos: { "Datos del contacto": items(datosContacto), "Preparar el aviso": items(preparado) } })[0].json.tareas;
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const [normal] = anotar({ analisis: null });
  assert.equal(normal.detalle, "Responderle a Lucía Fernández (lucia@ejemplo.com, 11 5555-0142): «Hola, quiero un presupuesto.»");
  assert.notEqual(normal.vence, hoy);
  const [urgente] = anotar(conAnalisis);
  assert.match(urgente.detalle, /^\[Reclamo, prioridad alta\] Responderle a Lucía/);
  assert.equal(urgente.vence, hoy);
});

prueba("detalle según la planilla, la IA y las tareas", () => {
  const detalle = (nodos, preparado = { analisis: null, iaFallo: false }) =>
    correr("armar-detalle.js", {
      nodos: { "Datos del contacto": items(contactoFila), "Preparar el aviso": items(preparado), "Qué anotar": items({ tareas: [{}] }), ...nodos },
    })[0].json;
  assert.deepEqual(detalle({}), {
    resultado: "ok",
    detalle: "Cliente nuevo: Lucía (lucia@ejemplo.com). Guardado en la planilla, bienvenida enviada y vendedor avisado.",
  });
  const fallo = detalle({ "La planilla falló": items({ planillaFallo: true }) });
  assert.equal(fallo.resultado, "error");
  assert.match(fallo.detalle, /no pudimos guardarlo en tu planilla de clientes/);
  assert.deepEqual(correr("planilla-fallo.js", { previo: "Guardar en la planilla" })[0].json, { planillaFallo: true, paso: "Guardar en la planilla" });

  const completo = detalle({ "Anotar en pendientes": items({}) }, conAnalisis);
  assert.match(completo.detalle, /vendedor avisado\. La IA la clasificó como reclamo, prioridad alta\. Tarea anotada en tu planilla de pendientes\.$/);
  const sinTarea = detalle({ "Anotar en pendientes": items({}), "Las tareas fallaron": items({}) }, { analisis: null, iaFallo: true });
  assert.equal(sinTarea.resultado, "error");
  assert.match(sinTarea.detalle, /Esta vez la IA no pudo analizar la consulta\. No pudimos anotar la tarea/);
});

terminar();
