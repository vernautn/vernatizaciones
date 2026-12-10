// Prueba el código de los nodos Code con mensajes de WhatsApp simulados.
//   node n8n/fuentes/respuestas-ia-mensajes/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  infoNegocio: "Abrimos de lunes a sábado de 9 a 20 h. Envíos en el día ($ 3.000).",
  emailAviso: "yo@empresa.com",
  empresa: "Ferretería Norte",
  numeroId: "123456",
};
const entrada = (cuerpo) => ({ "Nuevo mensaje": items({ body: { canal: "whatsapp", contacto: "5491155550000", nombre: "Laura", ...cuerpo } }) });
const armar = (cuerpo) =>
  correr("armar-pedido.js", { nodos: { "Datos de la configuración": items(config), ...entrada(cuerpo) } })[0].json;

prueba("armar el pedido: reglas, información del negocio y conversación en turnos", () => {
  const p = armar({
    texto: "¿Y hacen envíos?",
    historial: [
      { rol: "negocio", texto: "(un mensaje viejo nuestro, suelto)" },
      { rol: "cliente", texto: "Hola" },
      { rol: "cliente", texto: "¿Hasta qué hora abren?" },
      { rol: "negocio", texto: "¡Hola, Laura! Hasta las 20 h." },
    ],
  });
  assert.equal(p.usarIA, true);
  const sistema = p.pedido.system_instruction.parts[0].text;
  assert.match(sistema, /«Ferretería Norte»/);
  assert.match(sistema, /<<<\nAbrimos de lunes a sábado de 9 a 20 h\. Envíos en el día \(\$ 3\.000\)\.\n>>>/);
  assert.match(sistema, /el cliente se llama Laura/);
  assert.match(sistema, /Ahora es \S+ \d+ de \S+ de \d{4}.* \d{2}:\d{2} \(hora de Argentina\)/);
  assert.deepEqual(
    p.pedido.contents.map((t) => [t.role, t.parts[0].text]),
    [
      ["user", "Hola\n¿Hasta qué hora abren?"],
      ["model", "¡Hola, Laura! Hasta las 20 h."],
      ["user", "¿Y hacen envíos?"],
    ],
  );
  assert.equal(p.pedido.generationConfig.responseMimeType, "application/json");
});

prueba("armar el pedido: un audio o una foto no pasan por la IA", () => {
  const p = armar({ texto: "", tipo: "audio", historial: [] });
  assert.equal(p.usarIA, false);
  assert.match(p.respuesta, /solo puedo leer mensajes escritos/);
});

const leer = (pedido, salida, previo) =>
  correr("leer-respuesta.js", { entrada: items(salida), nodos: { "Armar el pedido": items(pedido) }, previo })[0].json;
const gemini = (json, extra = {}) => ({
  candidates: [{ finishReason: "STOP", content: { parts: [{ text: "pensando…", thought: true }, { text: JSON.stringify(json) }] } }],
  ...extra,
});

prueba("leer la respuesta: la de la IA, o un respaldo si falló", () => {
  const pedido = armar({ texto: "¿Hacen envíos?", historial: [] });
  const ok = leer(pedido, gemini({ respuesta: "Sí, en el día por $ 3.000.", derivar: false }), "Pensar la respuesta con IA");
  assert.deepEqual([ok.respuesta, ok.derivar, ok.motivo, ok.contacto], ["Sí, en el día por $ 3.000.", false, "", "5491155550000"]);
  assert.equal(ok.pedido, undefined);

  const deriva = leer(pedido, gemini({ respuesta: "Ya te escribe alguien.", derivar: true, motivo: "Quiere hacer un pedido" }), "Pensar la respuesta con IA");
  assert.deepEqual([deriva.derivar, deriva.motivo], [true, "Quiere hacer un pedido"]);
  assert.deepEqual([deriva.categoria, deriva.puntaje], ["", null], "si la IA no clasifica, no se inventa");
  assert.match(pedido.pedido.system_instruction.parts[0].text, /el cliente no lo ve\): en categoria/);

  const clasificada = leer(pedido, gemini({ respuesta: "Ya te escribe alguien.", derivar: true, categoria: "pedido", puntaje: 130 }), "Pensar la respuesta con IA");
  assert.deepEqual([clasificada.categoria, clasificada.puntaje], ["pedido", 100]);
  const rara = leer(pedido, gemini({ respuesta: "Hola", derivar: false, categoria: "venta", puntaje: "mucho" }), "Pensar la respuesta con IA");
  assert.deepEqual([rara.categoria, rara.puntaje], ["", null]);

  for (const [salida, nombre] of [
    [{ error: { message: "503" } }, "error de la IA"],
    [gemini({ respuesta: "x", derivar: false }, { promptFeedback: { blockReason: "SAFETY" } }), "bloqueo"],
    [{ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "no es JSON" }] } }] }, "basura"],
  ]) {
    const r = leer(pedido, salida, "Pensar la respuesta con IA");
    assert.equal(r.derivar, true, nombre);
    assert.match(r.respuesta, /te responde una persona/, nombre);
  }

  const sinIA = leer(armar({ texto: "", historial: [] }), {}, "¿Hace falta la IA?");
  assert.deepEqual([sinIA.derivar, /escritos/.test(sinIA.respuesta)], [false, true]);
});

const respuesta = {
  canal: "whatsapp",
  contacto: "5491155550000",
  nombre: "Laura",
  texto: "¿Puedo encargar 3 cajas de tornillos?",
  historial: [{ rol: "cliente", texto: "Hola" }],
  respuesta: "Ya le aviso a alguien del equipo para que te escriba.",
  derivar: true,
  motivo: "Quiere hacer un pedido",
};

prueba("armar el aviso: la conversación y el link para escribirle", () => {
  const aviso = (enviada) =>
    correr("armar-aviso.js", {
      nodos: { "Leer la respuesta": items(respuesta), ...(enviada ? { "Guardar la respuesta": items({}) } : {}) },
    })[0].json;
  const a = aviso(true);
  assert.equal(a.asunto, "Laura necesita que le respondas por WhatsApp");
  assert.match(a.texto, /^Laura \(\+5491155550000\) te escribió por WhatsApp/);
  assert.match(a.texto, /Motivo: Quiere hacer un pedido\./);
  assert.match(a.texto, /Cliente: Hola\nCliente: ¿Puedo encargar 3 cajas de tornillos\?\nRespuesta: Ya le aviso/);
  assert.match(a.texto, /https:\/\/wa\.me\/5491155550000$/);
  assert.doesNotMatch(a.texto, /Tipo de consulta/, "sin clasificación, no se muestra");
  const clasificado = correr("armar-aviso.js", {
    nodos: { "Leer la respuesta": items({ ...respuesta, categoria: "pedido", puntaje: 85 }), "Guardar la respuesta": items({}) },
  })[0].json;
  assert.match(clasificado.texto, /Motivo: Quiere hacer un pedido\.\nTipo de consulta: pedido · puntaje 85\/100\./);
  const b = aviso(false);
  assert.equal(b.asunto, "No pudimos responderle a Laura por WhatsApp");
  assert.doesNotMatch(b.texto, /Respuesta: /);
});

prueba("armar el detalle", () => {
  const detalle = (r, { enviada = true, avisado = false } = {}) =>
    correr("armar-detalle.js", {
      nodos: {
        "Leer la respuesta": items(r),
        ...(enviada ? { "Guardar la respuesta": items({}) } : {}),
        ...(avisado ? { "Avisarte por mail": items({}) } : {}),
      },
    })[0].json;
  assert.deepEqual(detalle({ ...respuesta, derivar: false, texto: "¿Hasta qué hora abren?" }), {
    resultado: "ok",
    detalle: "Respondimos por WhatsApp a Laura (+5491155550000), que preguntó «¿Hasta qué hora abren?».",
    cuentaVencida: "",
  });
  assert.match(detalle(respuesta, { avisado: true }).detalle, /Hace falta una persona: te mandamos la conversación por mail\.$/);
  const fallo = detalle(respuesta, { enviada: false, avisado: true });
  assert.equal(fallo.resultado, "error");
  assert.match(fallo.detalle, /^No pudimos responderle por WhatsApp a Laura .* Revisá la conexión de WhatsApp en Conexiones\.$/);
});

prueba("Instagram: el pedido, el límite de 1000 bytes, el aviso y el detalle", () => {
  const cuerpo = { canal: "instagram", contacto: "17841400000000000", nombre: "", texto: "¿Hacen envíos?", historial: [] };
  const pedido = correr("armar-pedido.js", {
    nodos: { "Datos de la configuración": items(config), "Nuevo mensaje": items({ body: cuerpo }) },
  })[0].json;
  const sistema = pedido.pedido.system_instruction.parts[0].text;
  assert.match(sistema, /^Respondés los mensajes de Instagram de «Ferretería Norte», en nombre del negocio/);
  assert.doesNotMatch(sistema, /aclará en pocas palabras que sos/);
  assert.match(sistema, /nunca digas ni des a entender que sos una persona/);

  // 700 «á» son 1400 bytes: se corta antes de los 1000.
  const larga = leer(pedido, gemini({ respuesta: "á".repeat(700), derivar: false }), "Pensar la respuesta con IA").respuesta;
  assert.ok(encodeURIComponent(larga).replace(/%[0-9A-F]{2}/g, "x").length <= 1000);
  assert.ok(larga.endsWith("…"));
  // En WhatsApp no hay ese límite.
  const enWhatsApp = leer(armar({ texto: "x", historial: [] }), gemini({ respuesta: "á".repeat(700), derivar: false }), "Pensar la respuesta con IA");
  assert.equal(enWhatsApp.respuesta.length, 700);

  const r = { ...respuesta, ...cuerpo, respuesta: "Ya te escribe alguien.", derivar: true };
  const aviso = correr("armar-aviso.js", {
    nodos: { "Leer la respuesta": items(r), "Guardar la respuesta": items({}) },
  })[0].json;
  assert.equal(aviso.asunto, "Un cliente necesita que le respondas por Instagram");
  assert.match(aviso.texto, /^Un cliente te escribió por Instagram/);
  assert.match(aviso.texto, /entrá a los mensajes de tu cuenta de Instagram/);
  assert.doesNotMatch(aviso.texto, /wa\.me|17841400000000000/);

  const detalle = correr("armar-detalle.js", { nodos: { "Leer la respuesta": items(r), "Guardar la respuesta": items({}) } })[0].json;
  assert.equal(detalle.detalle, "Respondimos por Instagram a un cliente, que preguntó «¿Hacen envíos?». Hace falta una persona.");
});

prueba("Messenger: el pedido, el aviso, el detalle y la tarea dicen Facebook, sin el id del cliente", () => {
  const cuerpo = { canal: "messenger", contacto: "24680135792468013", nombre: "", texto: "¿Tienen stock?", historial: [] };
  const pedido = correr("armar-pedido.js", {
    nodos: { "Datos de la configuración": items(config), "Nuevo mensaje": items({ body: cuerpo }) },
  })[0].json;
  assert.match(pedido.pedido.system_instruction.parts[0].text, /^Respondés los mensajes de Facebook Messenger de «Ferretería Norte»/);
  // Sin el límite de Instagram (Messenger acepta hasta 2000 caracteres; la IA no pasa de 1500).
  assert.equal(leer(pedido, gemini({ respuesta: "á".repeat(700), derivar: false }), "Pensar la respuesta con IA").respuesta.length, 700);

  const r = { ...respuesta, ...cuerpo, respuesta: "Ya te escribe alguien.", derivar: true };
  const aviso = correr("armar-aviso.js", {
    nodos: { "Leer la respuesta": items(r), "Guardar la respuesta": items({}) },
  })[0].json;
  assert.equal(aviso.asunto, "Un cliente necesita que le respondas por Facebook");
  assert.match(aviso.texto, /entrá a los mensajes de tu página de Facebook/);
  assert.doesNotMatch(aviso.texto, /wa\.me|24680135792468013/);

  const detalle = correr("armar-detalle.js", { nodos: { "Leer la respuesta": items(r), "Guardar la respuesta": items({}) } })[0].json;
  assert.equal(detalle.detalle, "Respondimos por Facebook a un cliente, que preguntó «¿Tienen stock?». Hace falta una persona.");
  const tareas = correr("que-anotar.js", { nodos: { "Leer la respuesta": items(r), "Guardar la respuesta": items({}) } })[0].json.tareas;
  assert.match(tareas[0].detalle, /^Responderle a un cliente por Facebook/);
});

prueba("armar el detalle: si Meta rechaza el permiso (190), la web marca la cuenta", () => {
  const conError = (error) =>
    correr("armar-detalle.js", {
      nodos: { "Leer la respuesta": items(respuesta), "Responder por WhatsApp": items({ error }) },
    })[0].json;
  const vencida = conError({ message: "Authorization failed - please check your credentials", description: "Error validating access token: Session has expired" });
  assert.equal(vencida.cuentaVencida, "whatsapp");
  assert.equal(vencida.resultado, "error");
  assert.match(vencida.detalle, /Meta dejó de aceptar el permiso de tu cuenta\. Volvé a conectar WhatsApp en Conexiones\.$/);
  const otro = conError({ message: "Bad request", description: "(#131030) Recipient phone number not in allowed list" });
  assert.equal(otro.cuentaVencida, "");
  assert.match(otro.detalle, /Revisá la conexión de WhatsApp/);
});

prueba("conversación nueva: la web la marca y, si la empresa lo pidió, le avisamos", () => {
  assert.equal(armar({ texto: "Hola", historial: [], nueva: true }).nueva, true);
  assert.equal(armar({ texto: "Hola", historial: [] }).nueva, false);

  const nueva = { ...respuesta, derivar: false, motivo: "", nueva: true, respuesta: "¡Hola, Laura! Sí, hacemos envíos." };
  const aviso = correr("armar-aviso.js", {
    nodos: { "Leer la respuesta": items(nueva), "Guardar la respuesta": items({}) },
  })[0].json;
  assert.equal(aviso.asunto, "Nueva conversación por WhatsApp: Laura");
  assert.match(aviso.texto, /^Laura \(\+5491155550000\) empezó una conversación por WhatsApp y le respondió la IA\. No hace falta que hagas nada/);
  assert.match(aviso.texto, /Respuesta: ¡Hola, Laura! Sí, hacemos envíos\./);
  assert.doesNotMatch(aviso.texto, /Motivo/);

  const detalle = correr("armar-detalle.js", {
    nodos: { "Leer la respuesta": items(nueva), "Guardar la respuesta": items({}), "Avisarte por mail": items({}) },
  })[0].json;
  assert.match(detalle.detalle, /Es una conversación nueva: te avisamos por mail\.$/);
});

prueba("planilla de información (#54): se suma al pedido y, si falla, se responde igual", () => {
  const conPlanilla = (leida, extra = {}) =>
    correr("armar-pedido.js", {
      nodos: {
        "Datos de la configuración": items({ ...config, planillaInfo: "P1", planillaInfoGid: "", ...extra }),
        ...entrada({ texto: "¿Cuánto sale la silla?", historial: [], entrante_id: "e-1" }),
        "Leer la información": items(leida),
      },
    })[0].json;
  const p = conPlanilla(
    grilla({
      Precios: [["Producto", "Precio", "Stock"], ["Silla de roble", "$ 45.000", 3], ["Mesa", "$ 120.000", ""], [], ["", "", ""]],
      Horarios: [["Sábados de 9 a 13 h"]],
    }),
  );
  assert.equal(p.estadoPlanilla, "leida");
  assert.equal(p.entranteId, "e-1");
  const sistema = p.pedido.system_instruction.parts[0].text;
  assert.match(
    sistema,
    /Información al día \(de la planilla del negocio; si no coincide con la de arriba, vale esta\):\n<<<\nPrecios:\nProducto: Silla de roble · Precio: \$ 45\.000 · Stock: 3\nProducto: Mesa · Precio: \$ 120\.000\n\nHorarios:\nSábados de 9 a 13 h\n>>>$/,
  );
  // Con la pestaña del link, solo esa.
  const soloHorarios = conPlanilla(grilla({ Precios: [["Producto", "Precio"], ["Silla", "$ 1"]], Horarios: [["Abierto"]] }), { planillaInfoGid: "1" });
  assert.doesNotMatch(soloHorarios.pedido.system_instruction.parts[0].text, /Silla/);
  // Si falla, se responde con lo de la configuración.
  const fallo = conPlanilla({ error: { message: "The resource you are requesting could not be found" } });
  assert.equal(fallo.estadoPlanilla, "fallo");
  assert.equal(fallo.usarIA, true);
  assert.doesNotMatch(fallo.pedido.system_instruction.parts[0].text, /Información al día/);
  assert.equal(conPlanilla({ error: { message: 'The credential "Google Sheets · B" needs to be reconnected.' } }).estadoPlanilla, "desconectada");
  assert.equal(conPlanilla(grilla({ Hoja: [] })).estadoPlanilla, "vacia");
  assert.equal(armar({ texto: "Hola", historial: [] }).estadoPlanilla, "", "sin planilla configurada");

  const detalle = (estadoPlanilla) =>
    correr("armar-detalle.js", {
      nodos: {
        "Armar el pedido": items({ estadoPlanilla }),
        "Leer la respuesta": items({ ...respuesta, derivar: false }),
        "Guardar la respuesta": items({}),
      },
    })[0].json;
  assert.equal(detalle("leida").resultado, "ok");
  assert.equal(detalle("fallo").resultado, "error");
  assert.match(detalle("fallo").detalle, /No pudimos leer tu planilla de información: la IA respondió solo con lo de la configuración/);
  assert.match(detalle("desconectada").detalle, /tu cuenta de Google se desconectó/);
  assert.equal(detalle("vacia").resultado, "ok");
});

prueba("cliente disconforme (#56): siempre deriva, el aviso lo dice y se anota", () => {
  const pedido = armar({ texto: "Hace una semana que espero el pedido y nadie me contesta", historial: [] });
  assert.match(pedido.pedido.system_instruction.parts[0].text, /insatisfecho = true y derivar = true/);
  assert.deepEqual(pedido.pedido.generationConfig.responseSchema.properties.insatisfecho, {
    type: "BOOLEAN",
    description: "true si el cliente está molesto, disconforme o se queja",
  });
  const r = leer(pedido, gemini({ respuesta: "Perdón por la demora, ya te escribe alguien.", derivar: false, insatisfecho: true, categoria: "reclamo" }), "Pensar la respuesta con IA");
  assert.deepEqual([r.derivar, r.insatisfecho, r.motivo, r.categoria], [true, true, "El cliente está disconforme", "reclamo"]);
  const tranquilo = leer(pedido, gemini({ respuesta: "Hola", derivar: false }), "Pensar la respuesta con IA");
  assert.equal(tranquilo.insatisfecho, false);

  const molesto = { ...respuesta, ...r, texto: pedido.texto };
  const aviso = correr("armar-aviso.js", { nodos: { "Leer la respuesta": items(molesto), "Guardar la respuesta": items({}) } })[0].json;
  assert.equal(aviso.asunto, "Laura está disconforme: respondele por WhatsApp");
  assert.match(aviso.texto, /parece molesto o disconforme\. La IA le pidió disculpas/);
  assert.match(aviso.texto, /Tipo de consulta: reclamo\./);
  const tarea = correr("que-anotar.js", { nodos: { "Leer la respuesta": items(molesto), "Guardar la respuesta": items({}) } })[0].json.tareas[0];
  assert.equal(tarea.detalle, "Responderle a Laura (+5491155550000) por WhatsApp (está disconforme): El cliente está disconforme");
  const detalle = correr("armar-detalle.js", {
    nodos: { "Leer la respuesta": items(molesto), "Guardar la respuesta": items({}), "Avisarte por mail": items({}) },
  })[0].json;
  assert.match(detalle.detalle, /El cliente parece disconforme: te mandamos la conversación por mail\.$/);
});

prueba("qué anotar: una tarea solo si hace falta una persona o no se pudo responder", () => {
  const anotar = (r, enviada = true) =>
    correr("que-anotar.js", { nodos: { "Leer la respuesta": items(r), ...(enviada ? { "Guardar la respuesta": items({}) } : {}) } })[0].json.tareas;
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  assert.deepEqual(anotar(respuesta), [{ detalle: "Responderle a Laura (+5491155550000) por WhatsApp: Quiere hacer un pedido", vence: hoy }]);
  assert.deepEqual(anotar({ ...respuesta, derivar: false }), []);
  assert.equal(anotar({ ...respuesta, derivar: false, motivo: "" }, false)[0].detalle, "Responderle a Laura (+5491155550000) por WhatsApp: no le pudimos responder");
  assert.equal(anotar({ ...respuesta, categoria: "pedido" })[0].detalle, "Responderle a Laura (+5491155550000) por WhatsApp (pedido): Quiere hacer un pedido");
  const ig = anotar({ ...respuesta, canal: "instagram", nombre: "", contacto: "1784" });
  assert.equal(ig[0].detalle, "Responderle a un cliente por Instagram: Quiere hacer un pedido");

  const detalle = (nodos) =>
    correr("armar-detalle.js", {
      nodos: { "Leer la respuesta": items(respuesta), "Guardar la respuesta": items({}), "Qué anotar": items({ tareas: [{}] }), ...nodos },
    })[0].json;
  assert.match(detalle({ "Anotar en pendientes": items({}) }).detalle, /Tarea anotada en tu planilla de pendientes\.$/);
  const fallo = detalle({ "Anotar en pendientes": items({}), "Las tareas fallaron": items({}) });
  assert.equal(fallo.resultado, "error");
  assert.match(fallo.detalle, /No pudimos anotar la tarea/);
});

terminar();
