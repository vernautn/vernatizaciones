// Prueba el código de los nodos Code con planillas simuladas.
//   node n8n/fuentes/contenido-redes/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planilla: "P1",
  gid: "",
  productos: "S1",
  productosGid: "",
  infoNegocio: "Mueblería en Bahía Blanca, muebles de roble.",
  redes: "Instagram, Facebook",
  cantidad: 3,
  destinatarios: "yo@empresa.com",
  empresa: "Muebles Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const mas = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const lunes = mas(hoy, -((new Date(`${hoy}T12:00:00Z`).getUTCDay() + 6) % 7));
const domingo = mas(lunes, 6);
const HOJA = "'Publicaciones'";
const TITULOS = ["Fecha", "Red", "Texto", "Hashtags", "Idea de imagen", "Estado", "Comentario"];
const PRODUCTOS = [["Producto", "Precio", "Stock"], ["Silla de roble", 45000, 3], ["Mesa", 120000, 0]];
const planear = (publicaciones, cambios = {}) => {
  const conf = { ...config, ...cambios };
  const pedidos = correr("planillas-a-leer.js", { entrada: items(conf) });
  const planillas = { publicaciones: grilla({ Publicaciones: publicaciones }), productos: grilla({ Stock: PRODUCTOS }) };
  return correr("que-hacer.js", {
    nodos: {
      "Datos de la configuración": items(conf),
      "Planillas a leer": pedidos,
      "Leer las planillas": items(...pedidos.map((p) => planillas[p.json.papel])),
    },
  })[0].json;
};

prueba("qué hacer: el pedido a la IA con los días libres, los productos con stock y lo publicado", () => {
  const plan = planear([TITULOS, [mas(lunes, -3), "Instagram", "La publicación de la semana pasada", "", "", "Publicada", ""]]);
  assert.equal(plan.lunes, lunes);
  assert.equal(plan.claveBorradores, `contenido-${lunes.replace(/-/g, "_")}`);
  assert.equal(plan.pedir, Math.min(3, plan.libres.length));
  assert.equal(plan.libres[0], hoy);
  assert.equal(plan.libres.at(-1), domingo);
  const sistema = plan.pedidoIA.system_instruction.parts[0].text;
  assert.match(sistema, /para Instagram, Facebook/);
  assert.match(sistema, /- Silla de roble \(\$ 45\.000\)/);
  assert.doesNotMatch(sistema, /Mesa/, "sin stock no se ofrece");
  assert.match(sistema, /no inventes precios, descuentos, sorteos ni promociones/);
  assert.match(sistema, /La publicación de la semana pasada/);
  assert.equal(plan.recordatorio, null);
  // Con la semana ya completa, no se pide nada.
  const llena = planear([TITULOS, ...[0, 1, 2].map((n) => [mas(lunes, n), "Instagram", `Post ${n}`, "", "", "Borrador", ""])]);
  assert.deepEqual([llena.pedir, llena.pedidoIA, llena.ids], [0, null, ""]);
});

prueba("qué hacer: el recordatorio de las aprobadas para hoy (no las borradores ni de otro día)", () => {
  const plan = planear([
    TITULOS,
    [hoy, "Instagram", "¡Llegaron las sillas nuevas!", "#muebles #roble", "Foto de la silla al sol", "Aprobada", ""],
    [hoy, "Facebook", "Borrador que no va", "", "", "Borrador", ""],
    [mas(hoy, 1), "Instagram", "Mañana", "", "", "Aprobada", ""],
  ]);
  assert.equal(plan.recordatorio.asunto, "Hoy toca publicar en Instagram");
  assert.match(plan.recordatorio.texto, /— Instagram —\n¡Llegaron las sillas nuevas!\n\n#muebles #roble\n\nIdea de imagen: Foto de la silla al sol/);
  assert.doesNotMatch(plan.recordatorio.texto, /Borrador que no va|Mañana/);
  assert.ok(plan.ids.includes(plan.recordatorio.clave));
});

const ideasIA = (publicaciones) => ({
  candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ publicaciones }) }] } }],
});

prueba("leer las ideas: solo días libres, una por día, sin fórmulas, en «Borrador»", () => {
  const plan = planear([]);
  const leer = (salida) => correr("leer-las-ideas.js", { entrada: items(salida), nodos: { "Qué hacer": items(plan) } })[0].json;
  const r = leer(
    ideasIA([
      { fecha: plan.libres[0], red: "Instagram", texto: "=Hola", hashtags: "#a #b", imagen: "Foto" },
      { fecha: plan.libres[0], red: "Facebook", texto: "Repetida el mismo día" },
      { fecha: "2020-01-01", red: "Instagram", texto: "Un día que no estaba en la lista" },
    ]),
  );
  assert.equal(r.ideas.length, 1);
  const c = Object.fromEntries(r.cuerpo.data.map((d) => [d.range, d.values[0][0]]));
  assert.equal(c[`${HOJA}!A1`], "Fecha", "planilla vacía: los títulos");
  assert.deepEqual([c[`${HOJA}!A2`], c[`${HOJA}!C2`], c[`${HOJA}!F2`]], [plan.libres[0], "'=Hola", "Borrador"]);
  const fallo = leer({ error: { message: "503" } });
  assert.deepEqual([fallo.hayIdeas, fallo.fallo, fallo.cuerpo.data], [false, true, []]);
});

prueba("mails y detalle: las ideas (si se anotaron) y lo de hoy (si es nuevo)", () => {
  const plan = planear([TITULOS, [hoy, "Instagram", "Hoy", "", "", "Aprobada", ""]]);
  const ideas = correr("leer-las-ideas.js", {
    entrada: items(ideasIA([{ fecha: plan.libres[0], red: "Instagram", texto: "Idea uno para la semana" }])),
    nodos: { "Qué hacer": items(plan) },
  })[0].json;
  const mails = (nodos) =>
    correr("mails.js", {
      nodos: { "Qué hacer": items(plan), "Datos de la configuración": items(config), "Leer las ideas": items(ideas), ...nodos },
    }).map((i) => i.json);
  const todos = mails({ "Anotar las ideas": items({}), "Filtrar los ya hechos": items({ nuevas: [plan.recordatorio.clave] }) });
  assert.deepEqual(todos.map((m) => m.tipo), ["ideas", "hoy"]);
  assert.match(todos[0].texto, /• \S+ \d\d\/\d\d · Instagram: Idea uno para la semana/);
  // Si la planilla falló, no se avisa de ideas; si lo de hoy ya salió, no se repite.
  assert.deepEqual(mails({ "Anotar las ideas": items({ error: { message: "403" } }), "Filtrar los ya hechos": items({ nuevas: [] }) }), [{ nada: true }]);

  const detalle = correr("armar-detalle.js", {
    nodos: {
      "Qué hacer": items(plan),
      "Leer las ideas": items(ideas),
      "Anotar las ideas": items({}),
      Mails: items(...todos),
      "Mandar los mails": items({ id: "1" }, { id: "2" }),
    },
  })[0].json;
  assert.equal(
    detalle.detalle,
    "La IA propuso 1 publicación para esta semana: quedó en «Borrador» en tu planilla. Te avisamos por mail. Te recordamos la publicación de hoy.",
  );
  assert.deepEqual(detalle.claves.split(",").sort(), [plan.claveBorradores, plan.recordatorio.clave].sort());
});

terminar();
