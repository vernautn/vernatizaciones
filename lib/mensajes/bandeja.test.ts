// Pruebas de lib/mensajes/bandeja.ts (npm test).
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { armarConversaciones, cantidadEsperando, duracionCorta, linkParaResponder, resumirBandeja, type MensajeBandeja } from "./bandeja.ts";

const AHORA = Date.parse("2026-11-08T15:00:00-03:00");
const hace = (min: number) => new Date(AHORA - min * 60_000).toISOString();
let n = 0;
const m = (datos: Partial<MensajeBandeja> & Pick<MensajeBandeja, "direccion" | "fecha">): MensajeBandeja => ({
  id: `m${++n}`,
  canal: "whatsapp",
  contacto: "5491155550000",
  nombre: null,
  texto: "x",
  categoria: null,
  derivar: null,
  insatisfecho: null,
  motivo: null,
  puntaje: null,
  atendidoEl: null,
  noEntregado: null,
  ...datos,
});

test("conversaciones: agrupa por canal y contacto, de la más reciente a la más vieja", () => {
  const lista = armarConversaciones(
    [
      m({ direccion: "entrante", fecha: hace(60), nombre: "Laura", derivar: false, categoria: "consulta" }),
      m({ direccion: "saliente", fecha: hace(59) }),
      m({ direccion: "entrante", fecha: hace(10), contacto: "549110000", derivar: false }),
      m({ direccion: "saliente", fecha: hace(9.9), contacto: "549110000" }),
      m({ direccion: "entrante", fecha: hace(30), canal: "instagram", contacto: "1784" }),
      m({ direccion: "saliente", fecha: hace(29), canal: "instagram", contacto: "1784" }),
    ],
    AHORA,
  );
  assert.deepEqual(lista.map((c) => c.clave), ["whatsapp:549110000", "instagram:1784", "whatsapp:5491155550000"]);
  assert.deepEqual(lista.map((c) => c.estado), ["al-dia", "al-dia", "al-dia"]);
  assert.equal(lista[2].nombre, "Laura");
  assert.equal(lista[2].categoria, "consulta");
});

test("conversaciones: esperan a una persona las derivadas, las de clientes disconformes y las sin respuesta", () => {
  const [derivada] = armarConversaciones(
    [
      m({ direccion: "entrante", fecha: hace(50), derivar: true, motivo: "Quiere hacer un pedido", categoria: "pedido" }),
      m({ direccion: "saliente", fecha: hace(49) }),
      m({ direccion: "entrante", fecha: hace(20), derivar: false }),
      m({ direccion: "saliente", fecha: hace(19) }),
    ],
    AHORA,
  );
  assert.deepEqual([derivada.estado, derivada.esperaDesde, derivada.motivo], ["espera", hace(50), "Quiere hacer un pedido"]);

  const [molesto] = armarConversaciones([m({ direccion: "entrante", fecha: hace(5), insatisfecho: true, derivar: true }), m({ direccion: "saliente", fecha: hace(4) })], AHORA);
  assert.deepEqual([molesto.estado, molesto.insatisfecho], ["espera", true]);

  // Sin respuesta: solo pasado el margen (mientras, la IA está respondiendo).
  assert.equal(armarConversaciones([m({ direccion: "entrante", fecha: hace(1) })], AHORA)[0].estado, "al-dia");
  assert.equal(armarConversaciones([m({ direccion: "entrante", fecha: hace(3) })], AHORA)[0].estado, "sin-respuesta");
  // Atendida: ya no espera.
  const atendida = armarConversaciones([m({ direccion: "entrante", fecha: hace(50), derivar: true, atendidoEl: hace(10) })], AHORA)[0];
  assert.deepEqual([atendida.estado, atendida.esperaDesde], ["al-dia", null]);
  // Los mensajes anteriores a la bandeja (sin clasificación) y respondidos no esperan.
  assert.equal(armarConversaciones([m({ direccion: "entrante", fecha: hace(90) }), m({ direccion: "saliente", fecha: hace(89) })], AHORA)[0].estado, "al-dia");
});

test("resumen: cuántas esperan, la más vieja, reclamos y tiempos de respuesta (#57)", () => {
  const mensajes = [
    // La IA respondió en 10 s; después hizo falta una persona, que la atendió a los 30 minutos.
    m({ direccion: "entrante", fecha: hace(120), derivar: false }),
    m({ direccion: "saliente", fecha: new Date(Date.parse(hace(120)) + 10_000).toISOString() }),
    m({ direccion: "entrante", fecha: hace(100), derivar: true, atendidoEl: hace(70) }),
    m({ direccion: "saliente", fecha: new Date(Date.parse(hace(100)) + 20_000).toISOString() }),
    // Otra conversación: reclamo de un cliente disconforme, esperando hace 40 minutos.
    m({ direccion: "entrante", fecha: hace(40), contacto: "54911222", derivar: true, insatisfecho: true, categoria: "reclamo" }),
    m({ direccion: "saliente", fecha: new Date(Date.parse(hace(40)) + 30_000).toISOString(), contacto: "54911222" }),
    // Otra: no se le pudo responder hace 15 minutos.
    m({ direccion: "entrante", fecha: hace(15), contacto: "54911333" }),
  ];
  const r = resumirBandeja(mensajes, AHORA);
  assert.deepEqual(
    [r.conversaciones, r.esperando, r.masViejaDesde, r.reclamos, r.respuestasIA, r.demoraIA, r.atendidas, r.demoraPersonas],
    [3, 2, hace(40), 1, 3, 20_000, 1, 30 * 60_000],
  );
  assert.equal(cantidadEsperando(mensajes, AHORA), 2);
  assert.deepEqual(resumirBandeja([], AHORA), {
    conversaciones: 0,
    esperando: 0,
    masViejaDesde: null,
    reclamos: 0,
    interesados: 0,
    demoraIA: null,
    respuestasIA: 0,
    demoraPersonas: null,
    atendidas: 0,
  });
});

test("interesados (#73): el puntaje más alto de la conversación", () => {
  const lista = armarConversaciones(
    [
      m({ direccion: "entrante", fecha: hace(30), puntaje: 40 }),
      m({ direccion: "saliente", fecha: hace(29) }),
      m({ direccion: "entrante", fecha: hace(20), puntaje: 85 }),
      m({ direccion: "saliente", fecha: hace(19) }),
      m({ direccion: "entrante", fecha: hace(10), contacto: "549110000" }),
      m({ direccion: "saliente", fecha: hace(9), contacto: "549110000" }),
    ],
    AHORA,
  );
  assert.deepEqual(lista.map((c) => c.interes), [null, 85]);
  assert.equal(resumirBandeja(lista.flatMap((c) => c.mensajes), AHORA).interesados, 1);
});

test("duraciones y link para responder", () => {
  assert.deepEqual([duracionCorta(12_000), duracionCorta(4 * 60_000), duracionCorta(200 * 60_000), duracionCorta(60 * 60_000), duracionCorta(50 * 3600_000)], ["12 s", "4 min", "3 h 20 min", "1 h", "2 días"]);
  assert.equal(linkParaResponder({ canal: "whatsapp", contacto: "5491155550000" }), "https://wa.me/5491155550000");
  assert.equal(linkParaResponder({ canal: "instagram", contacto: "1784" }), null);
});

test("conversaciones: una respuesta que Meta no entregó no cuenta como respondida", () => {
  const [c] = armarConversaciones(
    [
      m({ direccion: "entrante", fecha: hace(30), derivar: false }),
      m({ direccion: "saliente", fecha: hace(29), noEntregado: "Meta restringió la cuenta" }),
    ],
    AHORA,
  );
  assert.equal(c.estado, "sin-respuesta");
  assert.equal(cantidadEsperando(c.mensajes, AHORA), 1);
});
