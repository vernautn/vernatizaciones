// Prueba el código de los nodos Code con datos simulados del formulario y de Sheets.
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
};
const nodosConfig = { "Datos de la configuración": items(config) };
const webhook = (body) => items({ headers: {}, params: {}, query: {}, body });

prueba("contacto: arma el aviso al vendedor y la bienvenida", () => {
  const [{ json }] = correr("datos-contacto.js", {
    entrada: webhook({ nombre: "  Lucía   Fernández ", email: "lucia@ejemplo.com", telefono: "11 5555-0142", mensaje: "Hola,\nquiero un presupuesto." }),
    nodos: nodosConfig,
  });
  assert.equal(json.nombre, "Lucía Fernández");
  assert.equal(json.asuntoBienvenida, "¡Gracias por escribirnos, Lucía Fernández!");
  assert.equal(json.bienvenida, "Hola Lucía Fernández:\n\nGracias por contactarte con Ferretería Norte.\n\n¡Saludos!");
  assert.equal(json.asuntoAviso, "Cliente nuevo: Lucía Fernández");
  assert.match(json.aviso, /Mail: lucia@ejemplo\.com\nTeléfono: 11 5555-0142\nMensaje:\nHola,\nquiero un presupuesto\./);
  assert.match(json.fecha, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
});
prueba("contacto: sin teléfono ni mensaje", () => {
  const [{ json }] = correr("datos-contacto.js", { entrada: webhook({ nombre: "Juan", email: "juan@x.com" }), nodos: nodosConfig });
  assert.match(json.aviso, /Teléfono: \(no lo dejó\)\nMensaje:\n\(sin mensaje\)/);
  assert.equal(json.telefono, "");
});
prueba("contacto: sin mail válido (o disparado sin datos) avisa", () => {
  assert.throws(() => correr("datos-contacto.js", { entrada: webhook({ nombre: "Juan", email: "no-es-un-mail" }), nodos: nodosConfig }), /^Error: vz: /);
  assert.throws(() => correr("datos-contacto.js", { entrada: items({ headers: {}, body: {} }), nodos: nodosConfig }), /^Error: vz: /);
});

const hojas = { sheets: [{ properties: { sheetId: 0, title: "Ventas" } }, { properties: { sheetId: 9, title: "Clientes 2026" } }] };
prueba("pestaña por gid, por nombre o la primera", () => {
  const elegir = (gid) =>
    correr("elegir-pestania.js", { entrada: items(hojas), nodos: { "Datos de la configuración": items({ ...config, gid }) } })[0].json.hoja;
  assert.equal(elegir("0"), "'Ventas'");
  assert.equal(elegir(""), "'Clientes 2026'");
});

const datosContacto = { nombre: "Lucía", email: "lucia@ejemplo.com", telefono: "+54 11 5555", mensaje: "=IMPORTXML(\"x\")", fecha: "2026-10-21 12:07" };
const filaPara = (encabezados) =>
  correr("armar-fila.js", {
    entrada: items(encabezados === null ? { range: "A1:Z1" } : { values: [encabezados] }),
    nodos: { "Datos del contacto": items(datosContacto), "Elegir la pestaña": items({ hoja: "'Clientes'" }) },
  })[0].json;
prueba("fila: planilla vacía lleva los títulos", () => {
  const { cuerpo, hoja } = filaPara(null);
  assert.equal(hoja, "'Clientes'");
  assert.deepEqual(cuerpo.values, [
    ["Fecha", "Nombre", "Email", "Teléfono", "Mensaje"],
    ["2026-10-21 12:07", "Lucía", "lucia@ejemplo.com", "+54 11 5555", "=IMPORTXML(\"x\")"],
  ]);
});
prueba("fila: sigue los títulos de la planilla", () => {
  assert.deepEqual(filaPara(["Correo", "Nombre y apellido", "Origen", "Consulta"]).cuerpo.values, [
    ["lucia@ejemplo.com", "Lucía", "", "=IMPORTXML(\"x\")"],
  ]);
});

prueba("detalle según si la planilla falló", () => {
  const detalle = (nodos) => correr("armar-detalle.js", { nodos: { "Datos del contacto": items(datosContacto), ...nodos } })[0].json;
  assert.deepEqual(detalle({}), {
    resultado: "ok",
    detalle: "Cliente nuevo: Lucía (lucia@ejemplo.com). Guardado en la planilla, bienvenida enviada y vendedor avisado.",
  });
  const fallo = detalle({ "La planilla falló": items({ planillaFallo: true }) });
  assert.equal(fallo.resultado, "error");
  assert.match(fallo.detalle, /no pudimos guardarlo en tu planilla de clientes/);
  assert.deepEqual(correr("planilla-fallo.js", { previo: "Guardar en la planilla" })[0].json, { planillaFallo: true, paso: "Guardar en la planilla" });
});

terminar();
