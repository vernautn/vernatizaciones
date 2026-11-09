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

prueba("revisar el turno: la confirmación lleva el link del turno, y el evento, el mail del cliente", () => {
  const conLink = correr("revisar-turno.js", {
    entrada: items({ accion: "reservar", ocupados: [] }),
    nodos: {
      "Datos de la configuración": items({ ...config, texto: "Hola {cliente}: te esperamos.\n\nPara cambiarlo: {link}\n\n{empresa}" }),
      "Pedido de reserva": items({ body: { accion: "reservar", turno: lucia, link: "https://app/turno/abc" } }),
      "Leer los turnos": items({ values: planilla }),
      "Elegir la pestaña": items({ hoja: "'Turnos'" }),
    },
  })[0].json;
  assert.equal(conLink.confirmacion.texto, "Hola Lucía: te esperamos.\n\nPara cambiarlo: https://app/turno/abc\n\nPeluquería Rulos");
  assert.deepEqual(conLink.evento.extendedProperties, { private: { vzMail: "lucia@ejemplo.com" } });
  // Si el texto de la empresa no tiene {link}, va al final.
  const alFinal = correr("revisar-turno.js", {
    entrada: items({ accion: "reservar", ocupados: [] }),
    nodos: {
      "Datos de la configuración": items(config),
      "Pedido de reserva": items({ body: { accion: "reservar", turno: lucia, link: "https://app/turno/abc" } }),
      "Leer los turnos": items({ values: planilla }),
      "Elegir la pestaña": items({ hoja: "'Turnos'" }),
    },
  })[0].json;
  assert.match(alFinal.confirmacion.texto, /Peluquería Rulos\n\nSi necesitás cambiarlo o cancelarlo, hacelo desde acá:\nhttps:\/\/app\/turno\/abc$/);
  // Sin link (no lo mandó la web), el renglón de {link} no queda.
  assert.equal(
    correr("revisar-turno.js", {
      entrada: items({ accion: "reservar", ocupados: [] }),
      nodos: {
        "Datos de la configuración": items({ ...config, texto: "Hola {cliente}.\nPara cambiarlo: {link}\n{empresa}" }),
        "Pedido de reserva": items({ body: { accion: "reservar", turno: lucia } }),
        "Leer los turnos": items({ values: planilla }),
        "Elegir la pestaña": items({ hoja: "'Turnos'" }),
      },
    })[0].json.confirmacion.texto,
    "Hola Lucía.\nPeluquería Rulos",
  );
});

// Desde el link del turno: un día que todavía no pasó.
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const masDias = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const FUTURO = masDias(10);
const OTRO = masDias(11);
const turnos = [
  encabezados,
  [FUTURO, "10:00", "Ana López", "Ana@Ejemplo.com", "", "Corte", "Reservado", ""],
  [FUTURO, "10:00", "Ana López", "ana@ejemplo.com", "", "Corte", "Cancelado", ""],
  [FUTURO, "11:00", "Juan Pérez", "juan@ejemplo.com", "", "Color", "Confirmado", ""],
  [FUTURO, "", "Rosa Espera", "rosa@ejemplo.com", "", "Corte", "Lista de espera", "Avisarle si se libera un turno ese día"],
  [OTRO, "", "Otra Espera", "otra@ejemplo.com", "", "", "Lista de espera", ""],
  [masDias(-3), "09:00", "Pasado", "p@ejemplo.com", "", "", "", ""],
];
const eventos = {
  items: [
    { id: "ev1", status: "confirmed", start: { dateTime: `${FUTURO}T10:00:00-03:00` }, end: { dateTime: `${FUTURO}T10:30:00-03:00` }, extendedProperties: { private: { vzMail: "ana@ejemplo.com" } } },
    { id: "ev2", status: "confirmed", start: { dateTime: `${FUTURO}T11:00:00-03:00` }, end: { dateTime: `${FUTURO}T11:30:00-03:00` }, description: "Cliente: Juan\nMail: juan@ejemplo.com" },
  ],
};
const sobreTurno = (body, values = turnos, cal = eventos) => {
  const ocupado = ocupar({ desde: `${FUTURO}T00:00:00-03:00`, hasta: `${OTRO}T23:59:00-03:00`, ...body }, values, cal);
  return correr("buscar-turno.js", {
    entrada: items(ocupado),
    nodos: {
      "Datos de la configuración": items(config),
      "Pedido de reserva": items({ body }),
      "Leer los turnos": items({ values }),
      "Elegir la pestaña": items({ hoja: "'Turnos'" }),
      "Leer tu calendario": items(cal),
    },
  })[0].json;
};
const celdas = (data) => Object.fromEntries(data.map((d) => [d.range, d.values[0][0]]));

prueba("turno desde su link: ver (la lista de espera no cuenta como turno)", () => {
  const r = sobreTurno({ accion: "ver", fecha: FUTURO, hora: "10:00" });
  assert.equal(r.cambia, false);
  assert.deepEqual(r.respuesta, {
    ok: true,
    turnos: [
      { mail: "ana@ejemplo.com", cliente: "Ana López", servicio: "Corte", cancelado: false, confirmado: false },
      { mail: "ana@ejemplo.com", cliente: "Ana López", servicio: "Corte", cancelado: true, confirmado: false },
    ],
  });
  // La lista de espera no ocupa horarios.
  assert.equal(ocupar({ accion: "horarios", desde: `${FUTURO}T00:00:00-03:00`, hasta: `${FUTURO}T23:59:00-03:00` }, turnos, {}).ocupados.length, 2);
});

prueba("turno desde su link: confirmar", () => {
  const r = sobreTurno({ accion: "confirmar", fecha: FUTURO, hora: "10:00", mail: "ana@ejemplo.com" });
  assert.deepEqual([r.cambia, r.respuesta, r.calendario.metodo, r.mails.length], [true, { ok: true, estado: "confirmado" }, "", 0]);
  assert.deepEqual(celdas(r.cuerpo.data), { "'Turnos'!G2": "Confirmado" });
  // Ya confirmado: no se anota nada.
  assert.deepEqual(sobreTurno({ accion: "confirmar", fecha: FUTURO, hora: "11:00", mail: "juan@ejemplo.com" }), {
    cambia: false,
    respuesta: { ok: true, estado: "confirmado" },
  });
  // No existe, ya pasó o no es su mail.
  assert.equal(sobreTurno({ accion: "confirmar", fecha: FUTURO, hora: "10:00", mail: "otro@ejemplo.com" }).respuesta.motivo, "no-existe");
  assert.equal(sobreTurno({ accion: "confirmar", fecha: masDias(-3), hora: "09:00", mail: "p@ejemplo.com" }).respuesta.motivo, "paso");
});

prueba("turno desde su link: cancelar (planilla, calendario, mails y lista de espera de ese día)", () => {
  const r = sobreTurno({ accion: "cancelar", fecha: FUTURO, hora: "10:00", mail: "ana@ejemplo.com", linkReservas: "https://app/reservar/t" });
  assert.deepEqual(celdas(r.cuerpo.data), { "'Turnos'!G2": "Cancelado" });
  assert.deepEqual(r.calendario, { metodo: "DELETE", url: "https://www.googleapis.com/calendar/v3/calendars/primary/events/ev1", cuerpo: {} });
  assert.deepEqual(r.mails.map((m) => [m.tipo, m.para, m.responderA]), [
    ["cliente", "ana@ejemplo.com", "turnos@rulos.com"],
    ["empresa", "turnos@rulos.com", "ana@ejemplo.com"],
    ["espera", "rosa@ejemplo.com", "turnos@rulos.com"],
  ]);
  assert.match(r.mails[0].texto, /quedó cancelado\.\n\nSi querés sacar otro, elegí el día y la hora acá:\nhttps:\/\/app\/reservar\/t/);
  assert.match(r.mails[2].asunto, /^Se liberó un turno el \S+ \d\d\/\d\d a las 10:00$/);
  assert.match(r.mails[2].texto, /^Hola Rosa:\n\nTe anotaste en la lista de espera de Peluquería Rulos/);
  assert.equal(r.ids, r.mails[2].clave);
  assert.match(r.detalle, /^Ana López canceló su turno del /);
  // El evento viejo (sin la marca) se reconoce por el mail en la descripción.
  assert.equal(sobreTurno({ accion: "cancelar", fecha: FUTURO, hora: "11:00", mail: "juan@ejemplo.com" }).calendario.url.endsWith("/ev2"), true);
  // Un turno cancelado no se vuelve a cancelar.
  assert.equal(sobreTurno({ accion: "cancelar", fecha: FUTURO, hora: "10:00", mail: "ana@ejemplo.com" }, [encabezados, turnos[2]]).respuesta.motivo, "cancelado");
});

prueba("turno desde su link: cambiar de día y hora (si está libre)", () => {
  const pedir = (nueva) =>
    sobreTurno({ accion: "cambiar", fecha: FUTURO, hora: "10:00", mail: "ana@ejemplo.com", nueva, link: "https://app/turno/nuevo" });
  assert.deepEqual(pedir({ fecha: FUTURO, hora: "11:00" }).respuesta, { ok: false, motivo: "ocupado" });
  // A otra hora del mismo día que se pisa con su propio turno: se puede (su turno no cuenta).
  const r = pedir({ fecha: FUTURO, hora: "10:15" });
  assert.equal(r.respuesta.ok, true);
  const otro = pedir({ fecha: OTRO, hora: "16:00" });
  assert.deepEqual(otro.respuesta, { ok: true, estado: "cambiado", fecha: OTRO, hora: "16:00" });
  assert.deepEqual(celdas(otro.cuerpo.data), { "'Turnos'!A2": OTRO, "'Turnos'!B2": "16:00", "'Turnos'!G2": "Reservado" });
  assert.equal(otro.calendario.metodo, "PATCH");
  assert.deepEqual(otro.calendario.cuerpo.start, { dateTime: `${OTRO}T16:00:00-03:00`, timeZone: "America/Argentina/Buenos_Aires" });
  assert.deepEqual(otro.mails.map((m) => m.tipo), ["cliente", "empresa"]);
  assert.match(otro.mails[0].texto, /^Hola Ana: te esperamos el \S+ \d\d\/\d\d a las 16:00 \(Corte\)\. Peluquería Rulos\n\nSi necesitás cambiarlo o cancelarlo, hacelo desde acá:\nhttps:\/\/app\/turno\/nuevo$/);
  assert.match(otro.mails[1].texto, /Antes: .* a las 10:00\nAhora: .* a las 16:00/);
  // Sin el evento en el calendario, se crea uno nuevo.
  const sinEvento = sobreTurno({ accion: "cambiar", fecha: FUTURO, hora: "10:00", mail: "ana@ejemplo.com", nueva: { fecha: OTRO, hora: "16:00" } }, turnos, { items: [] });
  assert.equal(sinEvento.calendario.metodo, "POST");
  assert.deepEqual(sinEvento.calendario.cuerpo.extendedProperties, { private: { vzMail: "ana@ejemplo.com" } });
});

prueba("mails y detalle de un cambio: la lista de espera sin repetir, y lo que falló", () => {
  const r = sobreTurno({ accion: "cancelar", fecha: FUTURO, hora: "10:00", mail: "ana@ejemplo.com", linkReservas: "https://app/reservar/t" });
  const mails = (nuevas) =>
    correr("mails-del-cambio.js", { nodos: { "Buscar el turno": items(r), "Filtrar los ya avisados": items({ nuevas }) } }).map((i) => i.json);
  assert.deepEqual(mails([]).map((m) => m.tipo), ["cliente", "empresa"], "Rosa ya tenía el aviso de ese horario");
  const todos = mails([r.ids]);
  assert.equal(todos.length, 3);
  const detalle = correr("detalle-del-cambio.js", {
    nodos: {
      "Buscar el turno": items(r),
      "Cambiar tu calendario": items({}),
      "Mails del cambio": items(...todos),
      "Mandar los mails del cambio": items({ id: "1" }, { error: { message: "x" } }, { id: "3" }),
    },
  })[0].json;
  assert.equal(detalle.resultado, "error");
  assert.match(detalle.detalle, /Lo sacamos de tu calendario\. Avisamos a 1 persona de la lista de espera de ese día\. No pudimos mandar 1 mail \(turnos@rulos\.com\)\.$/);
  assert.equal(detalle.claves, r.ids);
  // Al borrar, si el evento ya no estaba (410), está bien: no hay nada que hacer a mano.
  const yaBorrado = correr("detalle-del-cambio.js", {
    nodos: { "Buscar el turno": items(r), "Cambiar tu calendario": items({ error: { message: "410 - Resource has been deleted" } }) },
  })[0].json;
  assert.match(yaBorrado.detalle, /Lo sacamos de tu calendario\./);
  assert.equal(yaBorrado.resultado, "ok");
  const confirmado = sobreTurno({ accion: "confirmar", fecha: FUTURO, hora: "10:00", mail: "ana@ejemplo.com" });
  assert.deepEqual(
    correr("mails-del-cambio.js", { nodos: { "Buscar el turno": items(confirmado) } }).map((i) => i.json),
    [{ nada: true }],
  );
  assert.deepEqual(correr("detalle-del-cambio.js", { nodos: { "Buscar el turno": items(confirmado) } })[0].json, {
    resultado: "ok",
    detalle: `Ana López confirmó su turno del ${confirmado.detalle.match(/del (.*) \(Corte\)/)[1]} (Corte).`,
    claves: "",
  });
});

prueba("lista de espera: una fila más de la planilla, sin hora y sin repetir", () => {
  const anotar = (espera, values = turnos) =>
    correr("preparar-espera.js", {
      nodos: {
        "Pedido de reserva": items({ body: { accion: "espera", espera } }),
        "Leer los turnos": items({ values }),
        "Elegir la pestaña": items({ hoja: "'Turnos'" }),
      },
    })[0].json;
  const r = anotar({ fecha: OTRO, nombre: " Leo  Paz ", mail: "LEO@mail.com", telefono: "291 555", servicio: "Corte" });
  assert.equal(r.yaEsta, false);
  assert.deepEqual(r.cuerpo, { values: [[OTRO, "", "Leo Paz", "leo@mail.com", "'291 555", "Corte", "Lista de espera", "Avisarle si se libera un turno ese día"]] });
  assert.match(r.detalle, /^Leo Paz se anotó en la lista de espera para el /);
  assert.equal(anotar({ fecha: FUTURO, nombre: "Rosa", mail: "rosa@ejemplo.com" }).yaEsta, true);
  assert.deepEqual(anotar({ fecha: OTRO, nombre: "Leo", mail: "leo@mail.com" }, []).cuerpo.values[0], encabezados);
  assert.throws(() => anotar({ fecha: OTRO, nombre: "", mail: "leo@mail.com" }), /no trae/);
});

terminar();
