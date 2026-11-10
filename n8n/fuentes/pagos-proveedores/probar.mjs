// Prueba el código de los nodos de «Pagos a proveedores» con datos simulados.
//   node n8n/fuentes/pagos-proveedores/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => new Date(Date.parse(`${hoy}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const dmy = (iso) => iso.split("-").reverse().join("/");
const config = {
  planilla: "G", gid: "", aprobadores: "duena@empresa.com,socio@empresa.com", montoAprobacion: "100000",
  destinatarios: "admin@empresa.com,socio@empresa.com", diasAntes: "7", empresa: "Panadería Sol",
};
const TITULOS = ["Fecha de carga", "Proveedor", "CUIT", "Comprobante", "Fecha", "Vencimiento", "Monto", "PDF", "Categoría", "Estado"];
const planilla = [
  TITULOS,
  [dia(-5), "Inmobiliaria Centro", "", "Factura C 0001-00000045", dia(-8), dia(1), 380000, "https://drive.google.com/file/d/A/view", "Alquiler", ""],
  [dia(-4), "Gas del Sur SA", "", "Factura A 0001-00000099", dia(-4), dia(20), 52000, "", "Servicios", ""],
  [dia(-3), "Molinos del Sur SA", "", "Factura A 0004-00000101", dia(-3), dia(3), 160000, "", "Mercadería", "Aprobada"],
  [dia(-3), "Los Andes SRL", "", "Factura B 0003-00012345", dia(-3), dia(-1), 184250, "", "Mercadería", "Pagada"],
  [dia(-2), "Imprenta", "", "Factura C 0002-00000010", dia(-2), dia(5), 9000, "", "Publicidad", "En disputa"],
  [dia(-2), "Lácteos Norte", "", "Nota de crédito A 0007-00000010", dia(-2), "", -5000, "", "Mercadería", ""],
  [dia(-200), "Viejo", "", "Factura A 0001-00000001", dia(-200), dia(-190), 500000, "", "Otros", ""],
];
const nodosBase = (extra = {}) => ({
  "Datos de la configuración": items({ ...config, ...extra.config }),
  "Elegir la pestaña": items({ hoja: "'Gastos'" }),
  "Leer las facturas": items({ values: extra.valores ?? planilla }),
  "Qué pide la web": items({ accion: "", aMano: false, ...extra.pedido }),
});
const atender = (pedido, extra = {}) => correr("atender-pedido.js", { nodos: nodosBase({ ...extra, pedido }) })[0].json;
const ver = (extra) => atender({ accion: "ver" }, extra).respuesta;
const avisar = (extra = {}) => correr("que-avisar.js", { nodos: nodosBase(extra) })[0].json;
const claveDe = (proveedor, extra) => ver(extra).facturas.find((f) => f.proveedor === proveedor).clave;

prueba("qué pide la web: nada, ver, pedidos completos e incompletos", () => {
  const pide = (body) => correr("que-pide-la-web.js", { nodos: { "Ejecutar ahora": body === undefined ? undefined : items({ body }) } })[0].json;
  assert.deepEqual(pide(undefined), { accion: "", aMano: false });
  assert.equal(pide({}).accion, "");
  assert.equal(pide({}).aMano, true);
  assert.equal(pide({ accion: "ver" }).accion, "ver");
  const pago = pide({ accion: "pagar", clave: "4-0a1b2c3d", quien: "Admin@Empresa.com", fecha: "2026-11-09", medio: "  Transferencia ", operacion: "000123" });
  assert.deepEqual([pago.accion, pago.quien, pago.medio, pago.operacion], ["pagar", "admin@empresa.com", "Transferencia", "000123"]);
  assert.equal(pide({ accion: "rechazar", clave: "4-0a1b2c3d", quien: "duena@empresa.com" }).accion, "invalido");
  assert.equal(pide({ accion: "aprobar", clave: "4", quien: "duena@empresa.com" }).accion, "invalido");
  assert.equal(pide({ accion: "borrar" }).accion, "");
});

prueba("ver: en qué está cada factura (y lo viejo, las notas de crédito y los estados ajenos, afuera)", () => {
  const r = ver();
  assert.equal(r.ok, true);
  assert.equal(r.montoAprobacion, 100000);
  assert.equal(r.empresa, "Panadería Sol");
  assert.deepEqual(r.facturas.map((f) => [f.proveedor, f.estado]), [
    ["Los Andes SRL", "pagada"],
    ["Inmobiliaria Centro", "por-aprobar"],
    ["Molinos del Sur SA", "por-pagar"],
    ["Gas del Sur SA", "por-pagar"],
  ]);
  for (const f of r.facturas) assert.match(f.clave, /^\d{1,6}-[0-9a-f]{8}$/);
  // Sin monto mínimo, todas necesitan aprobación.
  assert.equal(ver({ config: { montoAprobacion: "" } }).facturas.find((f) => f.proveedor === "Gas del Sur SA").estado, "por-aprobar");
});

prueba("repetidas: la misma factura dos veces queda marcada (para no pagarla dos veces)", () => {
  const conRepetida = [...planilla, [dia(-1), "Los Andes S.R.L.", "", "FC B 3-12345", dia(-3), dia(-1), 184250, "", "Mercadería", ""]];
  const r = ver({ valores: conRepetida });
  const repetida = r.facturas.find((f) => f.proveedor === "Los Andes S.R.L.");
  assert.deepEqual([repetida.estado, repetida.repetidaDe], ["por-aprobar", 5]);
  assert.equal(r.facturas.find((f) => f.proveedor === "Los Andes SRL").repetidaDe, 0);
  const aviso = avisar({ valores: conRepetida });
  const linea = correr("un-mail-por-persona.js", {
    entrada: items({ links: { "duena@empresa.com": "https://app/pagos/D" } }),
    nodos: { "Qué avisar": items(aviso), "Filtrar los ya avisados": items({ nuevas: aviso.ids.split(",") }), "Datos de la configuración": items(config) },
  })[0].json.texto;
  assert.match(linea, /- Los Andes S\.R\.L\. · FC B 3-12345 · \$ 184\.250 · venció el .+ \(hace 1 día\) · ojo: parece la misma que la de la fila 5/);
});

prueba("aprobar: anota «Aprobada» con quién y cuándo (y agrega las columnas que faltan)", () => {
  const clave = claveDe("Inmobiliaria Centro");
  const r = atender({ accion: "aprobar", clave, quien: "duena@empresa.com" });
  assert.equal(r.anotar, true);
  assert.deepEqual(r.respuesta, { ok: true, estado: "aprobada" });
  const celdas = Object.fromEntries(r.cuerpo.data.map((c) => [c.range, c.values[0][0]]));
  assert.equal(celdas["'Gastos'!K1"], "Aprobación");
  assert.equal(celdas["'Gastos'!L1"], "Pagada el");
  assert.equal(celdas["'Gastos'!J2"], "Aprobada");
  assert.match(celdas["'Gastos'!K2"], /^Aprobada por duena@empresa\.com el \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
  assert.match(r.detalle, /^duena@empresa\.com aprobó el pago de Factura C 0001-00000045 de Inmobiliaria Centro por \$ 380\.000\.$/);
  // La que ya estaba aprobada, pagada o que no necesita aprobación, no.
  assert.deepEqual(atender({ accion: "aprobar", clave: claveDe("Molinos del Sur SA"), quien: "x@y.com" }).respuesta, { ok: false, motivo: "no-corresponde" });
  assert.deepEqual(atender({ accion: "aprobar", clave: claveDe("Los Andes SRL"), quien: "x@y.com" }).respuesta, { ok: false, motivo: "ya-pagada" });
  assert.deepEqual(atender({ accion: "aprobar", clave: claveDe("Gas del Sur SA"), quien: "x@y.com" }).respuesta, { ok: false, motivo: "no-corresponde" });
});

prueba("aprobar: si se corrieron las filas, la encuentra por su huella; si cambió, no", () => {
  const clave = claveDe("Inmobiliaria Centro");
  const corrida = [TITULOS, ["", "Nueva", "", "", "", "", 10, "", "", ""], ...planilla.slice(1)];
  const r = atender({ accion: "aprobar", clave, quien: "duena@empresa.com" }, { valores: corrida });
  assert.ok(r.cuerpo.data.some((c) => c.range === "'Gastos'!J3" && c.values[0][0] === "Aprobada"));
  const cambiada = planilla.map((f, i) => (i === 1 ? [...f.slice(0, 6), 390000, ...f.slice(7)] : f));
  assert.deepEqual(atender({ accion: "aprobar", clave, quien: "duena@empresa.com" }, { valores: cambiada }).respuesta, { ok: false, motivo: "no-existe" });
});

prueba("rechazar: con el motivo; una pagada ya no", () => {
  const r = atender({ accion: "rechazar", clave: claveDe("Molinos del Sur SA"), quien: "socio@empresa.com", motivo: "=no coincide con la orden" });
  assert.deepEqual(r.respuesta, { ok: true, estado: "rechazada" });
  const aprobacion = r.cuerpo.data.find((c) => c.range === "'Gastos'!K4").values[0][0];
  assert.match(aprobacion, /^Rechazada por socio@empresa\.com el .+: =no coincide con la orden$/);
  assert.deepEqual(atender({ accion: "rechazar", clave: claveDe("Los Andes SRL"), quien: "x@y.com", motivo: "x" }).respuesta, { ok: false, motivo: "ya-pagada" });
});

prueba("pagar: solo lo aprobado (o lo que no necesita aprobación); el número de operación como texto", () => {
  assert.deepEqual(atender({ accion: "pagar", clave: claveDe("Inmobiliaria Centro"), quien: "admin@empresa.com", fecha: hoy }).respuesta, { ok: false, motivo: "sin-aprobar" });
  const r = atender({ accion: "pagar", clave: claveDe("Molinos del Sur SA"), quien: "admin@empresa.com", fecha: dia(-1), medio: "Transferencia", operacion: "000123" });
  assert.deepEqual(r.respuesta, { ok: true, estado: "pagada" });
  const celdas = Object.fromEntries(r.cuerpo.data.map((c) => [c.range, c.values[0][0]]));
  assert.deepEqual([celdas["'Gastos'!J4"], celdas["'Gastos'!L4"], celdas["'Gastos'!M4"], celdas["'Gastos'!N4"]], ["Pagada", dia(-1), "Transferencia", "'000123"]);
  assert.match(r.detalle, new RegExp(`anotó el pago de .+ \\(el ${dmy(dia(-1))}, Transferencia, op\\. 000123\\)\\.$`));
  // Una sin aprobación necesaria también se puede pagar.
  assert.equal(atender({ accion: "pagar", clave: claveDe("Gas del Sur SA"), quien: "admin@empresa.com", fecha: hoy }).respuesta.estado, "pagada");
  assert.deepEqual(atender({ accion: "pagar", clave: claveDe("Los Andes SRL"), quien: "admin@empresa.com", fecha: hoy }).respuesta, { ok: false, motivo: "ya-pagada" });
});

prueba("planilla sin «Proveedor» o «Monto»: error claro", () => {
  assert.throws(() => atender({ accion: "ver" }, { valores: [["Fecha", "Detalle"]] }), /vz: A la planilla de gastos le falta «Proveedor» y «Monto»/);
});

// --- Los avisos ---
prueba("qué avisar: a cada persona lo suyo, una vez por día", () => {
  const conAMano = [...planilla, [dia(-1), "Fletes Rápidos", "", "Factura C 0001-00000003", dia(-1), dia(2), 150000, "", "Logística", "Aprobada"]];
  const r = avisar({ valores: conAMano });
  assert.deepEqual(r.resumen, { porAprobar: 1, porPagar: 2, aMano: 2 });
  const porMail = Object.fromEntries(r.personas.map((p) => [p.mail, p]));
  assert.deepEqual(Object.keys(porMail).sort(), ["admin@empresa.com", "duena@empresa.com", "socio@empresa.com"]);
  assert.deepEqual([porMail["duena@empresa.com"].rol, porMail["socio@empresa.com"].rol, porMail["admin@empresa.com"].rol], ["a", "ap", "p"]);
  // Gas del Sur vence en 20 días: todavía no va en «para pagar».
  const nombres = (claves) => claves.map((c) => r.facturas[c].proveedor);
  assert.deepEqual(nombres(porMail["admin@empresa.com"].porPagar), ["Fletes Rápidos", "Molinos del Sur SA"]);
  assert.deepEqual(nombres(porMail["duena@empresa.com"].porAprobar), ["Inmobiliaria Centro"]);
  // Molinos y Fletes figuran «Aprobada» sin que nadie las aprobara desde el link (las dos pasan el monto).
  assert.deepEqual(nombres(porMail["duena@empresa.com"].aMano.map((x) => x.clave)), ["Fletes Rápidos", "Molinos del Sur SA"]);
  assert.equal(porMail["admin@empresa.com"].aMano.length, 0);
  for (const id of r.ids.split(",")) assert.match(id, /^[A-Za-z0-9_-]{1,100}$/);
  // Sin nada pendiente, nadie recibe nada.
  assert.deepEqual(avisar({ valores: [TITULOS] }).personas, []);
});

prueba("un mail por persona: con su link, sin repetir lo ya avisado", () => {
  const conAMano = [...planilla, [dia(-1), "Fletes Rápidos", "", "Factura C 0001-00000003", dia(-1), dia(2), 150000, "", "Logística", "Aprobada"]];
  const quePasa = avisar({ valores: conAMano });
  const socio = quePasa.personas.find((p) => p.mail === "socio@empresa.com");
  const duena = quePasa.personas.find((p) => p.mail === "duena@empresa.com");
  const nuevas = [socio.claveDelDia, duena.claveDelDia, ...duena.aMano.slice(0, 1).map((x) => x.aviso)];
  const mails = correr("un-mail-por-persona.js", {
    entrada: items({ ok: true, links: { "socio@empresa.com": "https://app/pagos/S", "duena@empresa.com": "https://app/pagos/D", "admin@empresa.com": "https://app/pagos/A" } }),
    nodos: {
      "Qué avisar": items(quePasa),
      "Filtrar los ya avisados": items({ nuevas }),
      "Datos de la configuración": items(config),
    },
  }).map((x) => x.json);
  // A admin hoy ya le habíamos avisado (su clave no es nueva).
  assert.deepEqual(mails.map((m) => m.para), ["duena@empresa.com", "socio@empresa.com"]);
  const [m1, m2] = mails;
  assert.equal(m1.asunto, "Pagos a proveedores: 1 factura para aprobar");
  assert.match(m1.texto, new RegExp(`Tenés 1 factura para aprobar \\(\\$ 380\\.000\\):\\n- Inmobiliaria Centro · Factura C 0001-00000045 · \\$ 380\\.000 · vence el ${dmy(dia(1))} \\(mañana\\)`));
  // Solo la «aprobada en la planilla» que todavía no se avisó.
  assert.match(m1.texto, /Ojo: esta figura «Aprobada» en la planilla, pero nadie la aprobó desde el link\. Revisá que esté bien:\n- Fletes Rápidos/);
  assert.match(m1.texto, /Aprobalas o rechazalas acá \(el link es personal y sirve por dos semanas\):\nhttps:\/\/app\/pagos\/D/);
  assert.equal(m1.claves.split(",").length, 2);
  assert.equal(m2.asunto, "Pagos a proveedores: 1 factura para aprobar y 2 facturas para pagar");
  assert.match(m2.texto, /2 facturas para pagar en los próximos 7 días o ya vencidas \(\$ 310\.000\)/);
  assert.match(m2.texto, /Aprobalas, rechazalas o anotá los pagos acá/);
  // El socio también aprueba: le llega la misma advertencia (la clave es de la factura, no de la persona).
  assert.match(m2.texto, /Ojo: esta figura/);
  // Sin claves nuevas: nada.
  const nada = correr("un-mail-por-persona.js", {
    entrada: items({ links: {} }),
    nodos: { "Qué avisar": items(quePasa), "Filtrar los ya avisados": items({ nuevas: [] }), "Datos de la configuración": items(config) },
  });
  assert.deepEqual(nada.map((x) => x.json), [{ nada: true }]);
});

prueba("detalle: a quiénes se avisó y qué falló", () => {
  const resumen = { porAprobar: 1, porPagar: 2, aMano: 0 };
  const mails = [{ para: "duena@empresa.com", claves: "pagos-1" }, { para: "admin@empresa.com", claves: "pagos-2" }];
  const detalle = (enviados) =>
    correr("armar-detalle.js", { nodos: { "Qué avisar": items({ resumen }), "Un mail por persona": items(...mails), "Mandar los avisos": items(...enviados) } })[0].json;
  assert.deepEqual(detalle([{ id: "1" }, { id: "2" }]), {
    resultado: "ok",
    detalle: "1 factura espera aprobación y 2 facturas están para pagar. Les avisamos a duena@empresa.com y admin@empresa.com.",
    claves: "pagos-1,pagos-2",
  });
  const fallo = detalle([{ id: "1" }, { error: { message: "403" } }]);
  assert.deepEqual([fallo.resultado, fallo.claves], ["error", "pagos-1"]);
  assert.match(fallo.detalle, /No pudimos mandar 1 aviso: lo volvemos a intentar en la próxima vuelta\.$/);
  const yaAvisado = correr("armar-detalle.js", { nodos: { "Qué avisar": items({ resumen }), "Un mail por persona": items({ nada: true }) } })[0].json;
  assert.match(yaAvisado.detalle, /Hoy ya les habíamos avisado\.$/);
  const sinNada = correr("armar-detalle.js", { nodos: { "Qué avisar": items({ resumen: { porAprobar: 0, porPagar: 0, aMano: 0 } }) } })[0].json;
  assert.equal(sinNada.detalle, "No hay facturas para aprobar ni para pagar en los próximos días.");
});

prueba("detalle de un pedido de la web", () => {
  const [{ json }] = correr("detalle-pedido.js", { nodos: { "Atender el pedido": items({ detalle: "duena@empresa.com aprobó el pago de X." }) } });
  assert.deepEqual(json, { resultado: "ok", detalle: "duena@empresa.com aprobó el pago de X." });
});

terminar();
