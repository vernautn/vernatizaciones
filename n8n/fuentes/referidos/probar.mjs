// Prueba el código de los nodos Code con planillas de ventas y contactos simuladas.
//   node n8n/fuentes/referidos/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const config = {
  planillaVentas: "V",
  gidVentas: "",
  planillaContactos: "C",
  gidContactos: "",
  beneficio: "un 10% de descuento en tu próxima compra",
  destinatarios: "yo@empresa.com",
  escribirAlReferidor: "si",
  asunto: "¡Gracias por recomendarnos, {referidor}!",
  texto: "Hola {referidor}:\n\n{referido} ya es cliente de {empresa} gracias a vos. Tenés {beneficio}.\n\n{empresa}",
  empresa: "Pet Shop Sur",
};
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const VENTAS = [
  ["Fecha", "Cliente", "Mail", "Monto", "Recomendado por"],
  [dia(-200), "Ana López", "ana@ejemplo.com", 10000, ""],
  [dia(-100), "Rosa Díaz", "rosa@ejemplo.com", 5000, ""],
  // Recomendado en la misma venta (lo cargó la empresa al vender), por nombre: Ana tiene un solo mail.
  [dia(-5), "Juan Pérez", "juan@ejemplo.com", 20000, "Ana López"],
  [dia(-2), "Juan Pérez", "juan@ejemplo.com", 3000, ""],
  // Carla consultó por el formulario recomendada por Rosa (por mail) y compró después.
  [dia(-3), "Carla", "carla@ejemplo.com", 7000, ""],
  // Hace más de 30 días: entra al ranking, no se avisa.
  [dia(-60), "Tomás", "tomas@ejemplo.com", 4000, "Ana López"],
  // Se recomendó a sí mismo: no cuenta.
  [dia(-1), "Leo", "leo@ejemplo.com", 1000, "Leo"],
  // Recomendado por alguien que no conocemos: se avisa, pero sin mail para agradecerle.
  [dia(-1), "Mora", "mora@ejemplo.com", 2500, "Pedro del gimnasio"],
];
const CONTACTOS = [
  ["Fecha", "Nombre", "Email", "Mensaje", "Recomendado por"],
  [dia(-10), "Carla", "carla@ejemplo.com", "Precio del alimento", "rosa@ejemplo.com"],
  // Consultó recomendado pero todavía no compró.
  [dia(-4), "Sofía", "sofia@ejemplo.com", "¿Hacen envíos?", "Ana López"],
];
const leer = (cambios = {}, ventas = VENTAS, contactos = CONTACTOS) => {
  const c = { ...config, ...cambios };
  const pedidos = correr("planillas-a-leer.js", { entrada: items(c) });
  const respuestas = pedidos.map((p) => (p.json.papel === "ventas" ? grilla({ Ventas: ventas }) : grilla({ Contactos: contactos })));
  return correr("buscar-referidos.js", {
    entrada: items(...respuestas),
    nodos: { "Datos de la configuración": items(c), "Planillas a leer": pedidos },
  })[0].json;
};

prueba("buscar los referidos: recomendaciones que terminaron en venta", () => {
  const r = leer();
  assert.deepEqual(
    r.nuevos.map((c) => [c.referidor.nombre, c.referidor.mail, c.referido.nombre, c.compro, c.total]),
    [
      ["Ana López", "ana@ejemplo.com", "Juan Pérez", dia(-5), 23000],
      ["Rosa Díaz", "rosa@ejemplo.com", "Carla", dia(-3), 7000],
      ["Pedro del gimnasio", "", "Mora", dia(-1), 2500],
    ],
  );
  assert.equal(r.nuevos[0].clave, "referido-ana_ejemplo_com-juan_ejemplo_com");
  assert.equal(r.nuevos[0].claveGracias, "gracias-ana_ejemplo_com-juan_ejemplo_com");
  assert.equal(r.nuevos[2].claveGracias, "");
  assert.equal(r.ids.split(",").length, 5);
  assert.deepEqual(r.ranking.map((x) => [x.nombre, x.clientes, x.total]), [
    ["Ana López", 2, 27000],
    ["Rosa Díaz", 1, 7000],
    ["Pedro del gimnasio", 1, 2500],
  ]);
  // Sin agradecimientos, solo las claves de los avisos.
  assert.equal(leer({ escribirAlReferidor: "" }).ids.split(",").length, 3);
});

prueba("buscar los referidos: solo con ventas, y sin la columna", () => {
  const r = leer({ planillaContactos: "" });
  assert.deepEqual(r.nuevos.map((c) => c.referido.nombre), ["Juan Pérez", "Mora"]);
  assert.throws(
    () => leer({ planillaContactos: "" }, VENTAS.map((f) => f.slice(0, 4))),
    /vz: Para saber quién recomendó a quién, agregá la columna «Recomendado por»/,
  );
  assert.throws(() => leer({}, [["Cliente", "Monto"]]), /vz: En tu planilla de ventas falta la columna «Fecha»/);
  // Un nombre que llevan dos personas con mails distintos: no se adivina el mail.
  const repetido = [...VENTAS, [dia(-150), "Ana López", "otra.ana@ejemplo.com", 1000, ""]];
  const juan = leer({ planillaContactos: "" }, repetido).nuevos[0];
  assert.deepEqual([juan.referidor.mail, juan.claveGracias], ["", ""]);
});

const escribir = (r, nuevas, cambios = {}) =>
  correr("a-quienes-escribirles.js", {
    entrada: items({ nuevas }),
    nodos: { "Buscar los referidos": items(r), "Datos de la configuración": items({ ...config, ...cambios }) },
  });

prueba("a quiénes escribirles: aviso con el beneficio y agradecimientos", () => {
  const r = leer();
  const [plan] = escribir(r, r.ids.split(","));
  const p = plan.json;
  assert.equal(p.aviso.asunto, "3 clientes nuevos llegaron recomendados");
  assert.match(p.aviso.texto, /- Ana López recomendó a Juan Pérez, que compró el \d\d\/\d\d\/\d{4} \(\$ 23\.000 hasta hoy\)\./);
  assert.match(p.aviso.texto, /A cada uno de los que recomendaron le corresponde un 10% de descuento en tu próxima compra\./);
  assert.match(p.aviso.texto, /salvo a Pedro del gimnasio: no tenemos su mail/);
  assert.match(p.aviso.texto, /1\. Ana López: 2 clientes \(\$ 27\.000 en compras\)/);
  assert.deepEqual(p.candidatos.map((c) => [c.para, c.asunto]), [
    ["ana@ejemplo.com", "¡Gracias por recomendarnos, Ana!"],
    ["rosa@ejemplo.com", "¡Gracias por recomendarnos, Rosa!"],
  ]);
  assert.equal(p.candidatos[0].texto, "Hola Ana:\n\nJuan ya es cliente de Pet Shop Sur gracias a vos. Tenés un 10% de descuento en tu próxima compra.\n\nPet Shop Sur");
  assert.equal(p.clavesAviso, r.nuevos.map((c) => c.clave).join(","));

  // Ya avisado todo: termina acá. Solo falta un agradecimiento: sin aviso para vos.
  assert.deepEqual(escribir(r, []), []);
  const [solo] = escribir(r, [r.nuevos[1].claveGracias]);
  assert.equal(solo.json.aviso, null);
  assert.equal(solo.json.candidatos.length, 1);
  // Uno solo: el asunto lo nombra.
  const [uno] = escribir(r, [r.nuevos[0].clave], { escribirAlReferidor: "" });
  assert.equal(uno.json.aviso.asunto, "Ana López te recomendó a un cliente nuevo");
  assert.match(uno.json.aviso.texto, /activalo en la configuración/);
});

prueba("armar el detalle: claves solo de lo que salió", () => {
  const r = leer();
  const [plan] = escribir(r, r.ids.split(","));
  const detalle = (avisar, envios) =>
    correr("armar-detalle.js", {
      nodos: {
        "A quiénes escribirles": [plan],
        ...(avisar ? { Avisarte: items(avisar) } : {}),
        ...(envios ? { "Resultado de los envíos": items(envios) } : {}),
      },
    })[0].json;
  const ok = detalle({ id: "m1" }, { enviados: [{ nombre: "Ana López" }], fallidos: [{ nombre: "Rosa Díaz" }], claves: "gracias-a" });
  assert.match(ok.detalle, /^Recomendaciones que terminaron en venta: Ana López → Juan Pérez, Rosa Díaz → Carla, Pedro del gimnasio → Mora\. Te avisamos\. Les agradecimos a Ana López\. No pudimos escribirle a Rosa Díaz/);
  assert.equal(ok.claves, `${plan.json.clavesAviso},gracias-a`);
  assert.equal(ok.resultado, "error");
  const sinAviso = detalle({ error: { message: "x" } }, null);
  assert.equal(sinAviso.claves, "");
  assert.match(sinAviso.detalle, /No pudimos mandarte el aviso/);
});

terminar();
