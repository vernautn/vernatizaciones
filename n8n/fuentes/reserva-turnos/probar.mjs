// Prueba el código de los nodos Code con una planilla de turnos y un calendario simulados.
//   node n8n/fuentes/reserva-turnos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  duracion: 30,
  emailAviso: "turnos@rulos.com",
  asunto: "Tu turno quedó reservado: {fecha} a las {hora}",
  texto: "Hola {cliente}: te esperamos el {fecha} a las {hora} ({servicio}). {empresa}",
  empresa: "Peluquería Rulos",
};
const ms = (fecha, hora) => Date.parse(`${fecha}T${hora}:00-03:00`);
const serial = (iso) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000;
const DIA = "2026-11-05"; // jueves
const encabezados = ["Fecha", "Hora", "Cliente", "Mail", "Teléfono", "Servicio", "Estado", "Comentario"];
const planilla = [
  encabezados,
  [serial(DIA), 10 / 24, "Ana López", "ana@ejemplo.com", "", "Corte", "Reservado", ""],
  ["05/11/2026", "11:30", "Juan Pérez", "juan@ejemplo.com", "", "Color", "", ""],
  [serial(DIA), 12 / 24, "Cancela", "c@ejemplo.com", "", "Corte", "Cancelado", ""],
  [serial(DIA), "", "Sin hora", "s@ejemplo.com", "", "Corte", "", ""],
  [serial("2026-12-20"), "09:00", "Lejos", "l@ejemplo.com", "", "Corte", "", ""],
];
const calendario = {
  items: [
    { status: "confirmed", start: { dateTime: "2026-11-05T15:00:00-03:00" }, end: { dateTime: "2026-11-05T16:00:00-03:00" } },
    { status: "confirmed", transparency: "transparent", start: { dateTime: "2026-11-05T17:00:00-03:00" }, end: { dateTime: "2026-11-05T18:00:00-03:00" } },
    { status: "cancelled", start: { dateTime: "2026-11-05T09:00:00-03:00" }, end: { dateTime: "2026-11-05T10:00:00-03:00" } },
    { status: "confirmed", start: { date: "2026-11-06" }, end: { date: "2026-11-07" } },
  ],
};
const pedidoHorarios = { accion: "horarios", desde: "2026-11-05T00:00:00-03:00", hasta: "2026-11-07T00:00:00-03:00" };
const ocupar = (body, values = planilla, eventos = calendario) =>
  correr("horarios-ocupados.js", {
    entrada: items(eventos),
    nodos: {
      "Datos de la configuración": items(config),
      "Pedido de reserva": items({ body }),
      "Leer los turnos": items({ values }),
    },
  })[0].json;

prueba("horarios ocupados: turnos sin cancelar y eventos que ocupan, dentro del rango", () => {
  const r = ocupar(pedidoHorarios);
  assert.equal(r.accion, "horarios");
  assert.deepEqual(r.ocupados, [
    { inicio: ms(DIA, "10:00"), fin: ms(DIA, "10:30") },
    { inicio: ms(DIA, "11:30"), fin: ms(DIA, "12:00") },
    { inicio: ms(DIA, "15:00"), fin: ms(DIA, "16:00") },
    // Un evento de todo el día marcado como «ocupado».
    { inicio: ms("2026-11-06", "00:00"), fin: ms("2026-11-07", "00:00") },
  ]);
});
prueba("horarios ocupados: planilla vacía, sin eventos y sin columna Fecha", () => {
  assert.deepEqual(ocupar(pedidoHorarios, [], {}).ocupados, []);
  assert.deepEqual(ocupar(pedidoHorarios, [encabezados], {}).ocupados, []);
  assert.throws(() => ocupar(pedidoHorarios, [["Cliente", "Hora"], ["Ana", "10:00"]]), /^Error: vz: .*«Fecha»/);
  assert.throws(() => ocupar({ accion: "horarios" }), /desde/);
});

const pedirTurno = (turno, values = planilla, ocupados = ocupar(pedidoHorarios).ocupados) =>
  correr("revisar-turno.js", {
    entrada: items({ accion: "reservar", ocupados }),
    nodos: {
      "Datos de la configuración": items(config),
      "Pedido de reserva": items({ body: { accion: "reservar", turno } }),
      "Leer los turnos": items({ values }),
      "Elegir la pestaña": items({ hoja: "'Turnos'", titulo: "Turnos" }),
    },
  })[0].json;
const lucia = {
  fecha: DIA,
  hora: "10:30",
  servicio: "Corte",
  nombre: "  Lucía   Fernández ",
  mail: "lucia@ejemplo.com",
  telefono: "+54 9 11 5555-0142",
  comentario: "=HYPERLINK(\"x\")",
};

prueba("revisar el turno: si se superpone con otro, no está libre", () => {
  assert.deepEqual(pedirTurno({ ...lucia, hora: "11:45" }), { libre: false });
  assert.deepEqual(pedirTurno({ ...lucia, hora: "15:30" }), { libre: false });
  assert.equal(pedirTurno({ ...lucia, hora: "10:30" }).libre, true);
  assert.equal(pedirTurno({ ...lucia, hora: "11:00" }).libre, true);
});
prueba("revisar el turno: la fila sigue los títulos de la planilla, sin fórmulas", () => {
  const r = pedirTurno(lucia);
  assert.equal(r.hoja, "'Turnos'");
  assert.deepEqual(r.cuerpo, {
    values: [[DIA, "10:30", "Lucía Fernández", "lucia@ejemplo.com", "'+54 9 11 5555-0142", "Corte", "Reservado", "'=HYPERLINK(\"x\")"]],
  });
  const otroOrden = pedirTurno(lucia, [["Cliente", "Día", "Horario", "Notas"]]);
  assert.deepEqual(otroOrden.cuerpo.values, [["Lucía Fernández", DIA, "10:30", "'=HYPERLINK(\"x\")"]]);
});
prueba("revisar el turno: con la planilla vacía, primero los títulos del modelo", () => {
  const { cuerpo } = pedirTurno(lucia, []);
  assert.deepEqual(cuerpo.values[0], encabezados);
  assert.equal(cuerpo.values[1][2], "Lucía Fernández");
});
prueba("revisar el turno: el evento del calendario y la confirmación", () => {
  const r = pedirTurno(lucia);
  assert.equal(r.fecha, "jueves 05/11");
  assert.equal(r.evento.summary, "Corte: Lucía Fernández");
  assert.deepEqual(r.evento.start, { dateTime: "2026-11-05T10:30:00-03:00", timeZone: "America/Argentina/Buenos_Aires" });
  assert.deepEqual(r.evento.end, { dateTime: "2026-11-05T11:00:00-03:00", timeZone: "America/Argentina/Buenos_Aires" });
  assert.match(r.evento.description, /Teléfono: \+54 9 11 5555-0142/);
  assert.deepEqual(r.confirmacion, {
    para: "lucia@ejemplo.com",
    asunto: "Tu turno quedó reservado: jueves 05/11 a las 10:30",
    texto: "Hola Lucía: te esperamos el jueves 05/11 a las 10:30 (Corte). Peluquería Rulos",
  });
  const sinServicio = pedirTurno({ ...lucia, servicio: "" });
  assert.equal(sinServicio.evento.summary, "Turno: Lucía Fernández");
  assert.match(sinServicio.confirmacion.texto, /\(tu turno\)/);
});
prueba("revisar el turno: sin fecha, hora, nombre o mail válido no sigue", () => {
  for (const malo of [{ fecha: "5/11" }, { hora: "10" }, { nombre: " " }, { mail: "no-es-mail" }]) {
    assert.throws(() => pedirTurno({ ...lucia, ...malo }), /no trae/);
  }
});

const revisado = pedirTurno(lucia);
const avisar = (calendarioFallo, confirmacionFallo) =>
  correr("preparar-aviso.js", {
    nodos: {
      "Revisar el turno": items(revisado),
      "Agendar en tu calendario": items(calendarioFallo ? { error: { message: "403" } } : { id: "e1" }),
      "Confirmar al cliente": items(confirmacionFallo ? { error: { message: "x" } } : { id: "m1" }),
    },
  })[0].json;

prueba("preparar el aviso: los datos del turno y qué pasó", () => {
  const bien = avisar(false, false);
  assert.equal(bien.asunto, "Turno nuevo: Lucía Fernández, jueves 05/11 a las 10:30");
  assert.match(bien.texto, /^Lucía Fernández reservó un turno[\s\S]*Servicio: Corte\nMail: lucia@ejemplo\.com\nTeléfono:/);
  assert.match(bien.texto, /y en tu Google Calendar\.\nLe mandamos la confirmación/);
  const mal = avisar(true, true);
  assert.equal(mal.calendario, false);
  assert.match(mal.texto, /agendalo a mano\.\nNo pudimos mandarle la confirmación: avisale vos \(lucia@ejemplo\.com\)/);
  const sinDatos = correr("preparar-aviso.js", {
    nodos: {
      "Revisar el turno": items(pedirTurno({ ...lucia, servicio: "", telefono: "", comentario: "" })),
      "Agendar en tu calendario": items({}),
      "Confirmar al cliente": items({}),
    },
  })[0].json;
  assert.doesNotMatch(sinDatos.texto, /Servicio|Teléfono|Comentario|\n\n\n/);
});
prueba("armar el detalle: el turno y lo que hay que hacer a mano", () => {
  const detalle = (calendarioFallo, confirmacionFallo, avisoFallo) =>
    correr("armar-detalle.js", {
      nodos: {
        "Revisar el turno": items(revisado),
        "Preparar el aviso": items(avisar(calendarioFallo, confirmacionFallo)),
        Avisarte: items(avisoFallo ? { error: {} } : {}),
      },
    })[0].json;
  assert.deepEqual(detalle(false, false, false), {
    resultado: "ok",
    detalle: "Turno reservado: Lucía Fernández, jueves 05/11 a las 10:30 (Corte). Anotado en tu planilla y en tu calendario.",
  });
  const mal = detalle(true, true, true);
  assert.equal(mal.resultado, "error");
  assert.match(mal.detalle, /Anotado en tu planilla\. No pudimos agregarlo a tu Google Calendar[\s\S]*avisale vos\. No pudimos mandarte el aviso/);
});

terminar();
