// Prueba el código de los nodos Code con planillas y mensajes simulados.
//   node n8n/fuentes/lista-clientes/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const serial = (iso) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000;
const config = {
  planillaLista: "L1",
  gidLista: "",
  planillaContactos: "C1",
  gidContactos: "",
  planillaVentas: "V1",
  gidVentas: "",
  incluirMensajes: "si",
};

prueba("planillas a leer: la lista y las fuentes que estén configuradas", () => {
  const papeles = (extra) => correr("planillas-a-leer.js", { entrada: items({ ...config, ...extra }) }).map((i) => i.json.papel);
  assert.deepEqual(papeles({}), ["lista", "contactos", "ventas"]);
  assert.deepEqual(papeles({ planillaVentas: "" }), ["lista", "contactos"]);
});

const contactos = [
  ["Fecha", "Nombre", "Email", "Teléfono", "Mensaje"],
  ["2026-10-15 10:32", "Lucía Fernández", "Lucia@Ejemplo.com", "11 5555-0142", "Presupuesto"],
  ["2026-10-20 09:00", "Juan Pérez", "juan@ejemplo.com", "", "¿Envíos?"],
  ["2026-10-21 09:00", "=HYPERLINK(\"x\")", "raro@ejemplo.com", "", "Hola"],
];
const ventas = [
  ["Fecha", "Cliente", "Detalle", "Monto", "Mail"],
  [serial("2026-10-18") + 0.5, "Lucía F.", "Taladro", 85000, "lucia@ejemplo.com"],
  ["2026-10-22", "Lucía F.", "Mechas", 15000.5, "lucia@ejemplo.com"],
  ["2026-10-22", "Consumidor final", "Clavos", 2000, ""],
  ["2026-10-23", "Cliente de Mercado Pago", "Pedido", 5000, "mp@ejemplo.com"],
];
const mensajes = [
  // Lucía también escribió por WhatsApp: es la misma (mismos últimos 10 números).
  { canal: "whatsapp", contacto: "5491155550142", nombre: "Lu", primero: "2026-10-24T13:00:00Z", ultimo: "2026-10-25T02:30:00Z", mensajes: 3 },
  { canal: "whatsapp", contacto: "5491166660000", nombre: "Carlos", primero: "2026-10-24T13:00:00Z", ultimo: "2026-10-24T13:00:00Z", mensajes: 1 },
  { canal: "instagram", contacto: "17841400000000001", nombre: "", primero: "2026-10-23T13:00:00Z", ultimo: "2026-10-23T13:00:00Z", mensajes: 1 },
];
const calcular = ({ lista = [], extra = {}, conMensajes = true, sinVentas = false } = {}) => {
  const conf = { ...config, ...extra, ...(sinVentas ? { planillaVentas: "" } : {}) };
  const pedidos = correr("planillas-a-leer.js", { entrada: items(conf) });
  const planillas = { lista: grilla({ Clientes: lista }), contactos: grilla({ Contactos: contactos }), ventas: grilla({ Ventas: ventas }) };
  return correr("calcular-cambios.js", {
    nodos: {
      "Datos de la configuración": items(conf),
      "Planillas a leer": pedidos,
      "Leer las planillas": items(...pedidos.map((p) => planillas[p.json.papel])),
      ...(conMensajes ? { "Contactos de los mensajes": items({ ok: true, contactos: mensajes }) } : {}),
    },
  })[0].json;
};
const MODELO = ["Nombre", "Mail", "Teléfono", "Instagram", "Tipo", "Segmento", "Origen", "Campaña", "Primer contacto", "Último contacto", "Compras", "Total comprado", "Última compra"];
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const diasDesde = (iso) => Math.round((Date.parse(`${hoy}T12:00:00Z`) - Date.parse(`${iso}T12:00:00Z`)) / 86400000);
// Lucía compró 2 veces, la última el 22/10/2026 (el segmento depende de cuántos días pasaron).
const segmentoLucia = diasDesde("2026-10-22") > 180 ? "Inactivo" : diasDesde("2026-10-22") > 90 ? "En riesgo" : "Ocasional";

prueba("lista vacía: títulos y un cliente por persona, juntando las fuentes", () => {
  const r = calcular();
  assert.equal(r.hoja, "'Clientes'");
  assert.deepEqual(r.actualizar, []);
  assert.deepEqual(r.agregar[0], MODELO);
  assert.equal(r.nuevos, 6);
  const porMail = Object.fromEntries(r.agregar.slice(1).map((f) => [f[1] || f[2] || f[3], f]));
  assert.deepEqual(porMail["lucia@ejemplo.com"], [
    "Lucía F.", // el nombre más reciente
    "lucia@ejemplo.com",
    "'11 5555-0142",
    "",
    "Cliente", // ya compró
    segmentoLucia,
    "Compra, Formulario, WhatsApp",
    "", // no llegó por un anuncio
    "2026-10-15",
    "2026-10-24", // 25/10 a las 02:30 UTC es el 24 en Argentina
    2,
    100000.5,
    "2026-10-22",
  ]);
  assert.deepEqual(porMail["juan@ejemplo.com"].slice(4), ["Prospecto", "Prospecto", "Formulario", "", "2026-10-20", "2026-10-20", 0, 0, ""]);
  // Nada de fórmulas.
  assert.equal(porMail["raro@ejemplo.com"][0], "'=HYPERLINK(\"x\")");
  // Sin nombre: «Cliente de Mercado Pago» no es un nombre.
  assert.deepEqual(porMail["mp@ejemplo.com"].slice(0, 2), ["", "mp@ejemplo.com"]);
  assert.deepEqual(porMail["'+5491166660000"].slice(0, 7), ["Carlos", "", "'+5491166660000", "", "Prospecto", "Prospecto", "WhatsApp"]);
  assert.deepEqual(porMail["'17841400000000001"].slice(3, 7), ["'17841400000000001", "Prospecto", "Prospecto", "Instagram"]);
  // Las ventas sin mail ni teléfono no se pueden asignar a nadie.
  assert.ok(!r.agregar.some((f) => f[0] === "Consumidor final"));
});

prueba("lista con datos: completa lo vacío, recalcula lo suyo y no toca lo demás", () => {
  const lista = [
    ["Nombre", "Mail", "Teléfono", "Notas", "Origen", "Primer contacto", "Último contacto", "Compras", "Total comprado"],
    ["Lucía (la de Quilmes)", "lucia@ejemplo.com", "", "Le gusta Bosch", "Feria", serial("2026-09-01"), serial("2026-10-01"), 1, 85000],
    ["Juan Pérez", "juan@ejemplo.com", "", "", "Formulario", serial("2026-10-20"), serial("2026-10-20"), 0, 0],
    ["Sin datos para encontrarlo", "", "", "Nota", "", "", "", "", ""],
  ];
  const r = calcular({ lista });
  // Lucía: teléfono vacío → se completa; el nombre que puso la empresa se respeta; primer contacto sigue siendo septiembre.
  assert.deepEqual(r.actualizar, [
    { range: "'Clientes'!C2", values: [["'11 5555-0142"]] },
    { range: "'Clientes'!E2", values: [["Compra, Feria, Formulario, WhatsApp"]] },
    { range: "'Clientes'!G2", values: [["2026-10-24"]] },
    { range: "'Clientes'!H2", values: [[2]] },
    { range: "'Clientes'!I2", values: [[100000.5]] },
  ]);
  assert.equal(r.actualizados, 1); // Juan ya estaba al día
  // El de Instagram no entra: sin columna «Instagram» no se lo reconocería la próxima vez (se repetiría).
  assert.equal(r.nuevos, 3);
  assert.ok(!r.agregar.some((f) => f[4] === "Instagram"));
  assert.equal(r.agregar[0].length, 9); // sin títulos: la planilla ya tiene
  assert.equal(r.agregar[0][3], ""); // «Notas» queda vacía
  assert.equal(r.total, 5); // la fila sin mail ni teléfono no cuenta

  // Una segunda vuelta con lo ya escrito no cambia nada.
  const escrita = lista.map((f) => [...f]);
  escrita[1][2] = "11 5555-0142";
  escrita[1][4] = "Compra, Feria, Formulario, WhatsApp";
  escrita[1][6] = serial("2026-10-24");
  escrita[1][7] = 2;
  escrita[1][8] = 100000.5;
  for (const nueva of r.agregar) escrita.push(nueva.map((v) => (typeof v === "string" ? v.replace(/^'/, "") : v)));
  const otra = calcular({ lista: escrita });
  assert.deepEqual([otra.actualizar, otra.agregar, otra.nuevos, otra.actualizados], [[], [], 0, 0]);
});

prueba("sin ventas ni mensajes: no cuenta compras (las deja vacías)", () => {
  const r = calcular({ sinVentas: true, conMensajes: false });
  assert.equal(r.nuevos, 3);
  assert.deepEqual(r.agregar[1].slice(10), ["", "", ""]);
  assert.equal(r.agregar[1][4], "", "sin ventas no se sabe si es cliente o prospecto");
  assert.equal(r.agregar[1][5], "", "ni su segmento");
});

prueba("segmentos (#66) y campaña (#65)", () => {
  const dia = (n) => {
    const d = new Date(`${hoy}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
  };
  // 12 clientes con compras (para que haya VIP: el 10% que más compró).
  const filas = [["Fecha", "Cliente", "Detalle", "Monto", "Mail"]];
  const comprar = (mail, ...compras) => compras.forEach(([hace, monto]) => filas.push([dia(hace), mail, "x", monto, `${mail}@ej.com`]));
  comprar("nuevo", [10, 1000]);
  comprar("frecuente", [80, 1000], [40, 1000], [5, 1000]);
  comprar("vip", [100, 90000], [20, 90000]);
  comprar("riesgo", [150, 1000], [120, 1000]);
  comprar("inactivo", [300, 5000], [200, 5000]);
  comprar("ocasional", [70, 1000]);
  for (let i = 0; i < 6; i++) comprar(`relleno${i}`, [30, 500]);
  const contactosConCampania = [
    ["Fecha", "Nombre", "Email", "Teléfono", "Mensaje", "Campaña"],
    [`${dia(400)} 10:00`, "Nuevo", "nuevo@ej.com", "", "Hola", "instagram / anuncio / promo"],
    [`${dia(5)} 10:00`, "Nuevo", "nuevo@ej.com", "", "Otra vez", "Desde google.com"],
    [`${dia(3)} 10:00`, "Prospecto", "prospecto@ej.com", "", "Hola", ""],
  ];
  const conf = { ...config };
  const pedidos = correr("planillas-a-leer.js", { entrada: items(conf) });
  const planillas = { lista: grilla({ Clientes: [] }), contactos: grilla({ Contactos: contactosConCampania }), ventas: grilla({ Ventas: filas }) };
  const r = correr("calcular-cambios.js", {
    nodos: {
      "Datos de la configuración": items(conf),
      "Planillas a leer": pedidos,
      "Leer las planillas": items(...pedidos.map((p) => planillas[p.json.papel])),
    },
  })[0].json;
  const de = (mail) => r.agregar.find((f) => f[1] === `${mail}@ej.com`);
  assert.deepEqual(
    ["nuevo", "frecuente", "vip", "riesgo", "inactivo", "ocasional", "prospecto"].map((m) => de(m)[5]),
    ["Nuevo", "Frecuente", "VIP", "En riesgo", "Inactivo", "Ocasional", "Prospecto"],
  );
  // La campaña de la primera vez que llegó por el formulario.
  assert.equal(de("nuevo")[7], "instagram / anuncio / promo");
  assert.equal(de("prospecto")[7], "");

  // En una lista que ya existe: el segmento se recalcula, salvo que la empresa haya escrito otro; la campaña solo si está vacía.
  const lista = [
    ["Mail", "Segmento", "Campaña"],
    ["vip@ej.com", "Ocasional", ""],
    ["frecuente@ej.com", "Mayorista", ""],
    ["nuevo@ej.com", "", "Feria de octubre"],
  ];
  const r2 = correr("calcular-cambios.js", {
    nodos: {
      "Datos de la configuración": items(conf),
      "Planillas a leer": pedidos,
      "Leer las planillas": items(...pedidos.map((p) => ({ ...planillas, lista: grilla({ Clientes: lista }) })[p.json.papel])),
    },
  })[0].json;
  assert.deepEqual(r2.actualizar.slice(0, 2), [
    { range: "'Clientes'!B2", values: [["VIP"]] },
    { range: "'Clientes'!B4", values: [["Nuevo"]] },
  ]);
  assert.ok(!r2.actualizar.some((a) => a.range === "'Clientes'!C4"), "la campaña que escribió la empresa se respeta");
});

prueba("tipo: cliente o prospecto, sin pisar lo que escribió la empresa", () => {
  const lista = [
    ["Nombre", "Mail", "Tipo"],
    ["Lucía", "lucia@ejemplo.com", "Prospecto"], // ya compró: pasa a Cliente
    ["Juan", "juan@ejemplo.com", "Mayorista"], // lo escribió la empresa: no se toca
  ];
  const r = calcular({ lista });
  assert.ok(r.actualizar.some((a) => a.range === "'Clientes'!C2" && a.values[0][0] === "Cliente"));
  assert.ok(!r.actualizar.some((a) => a.range === "'Clientes'!C3"));
});

prueba("repetidos que ya estaban en la lista: se avisan y se marcan, sin borrar nada", () => {
  const lista = [
    ["Nombre", "Mail", "Teléfono", "Posible duplicado"],
    ["Lucía", "lucia@ejemplo.com", "", ""],
    ["Juan", "juan@ejemplo.com", "", ""],
    ["Lucía Fernández", "LUCIA@ejemplo.com", "", ""], // mismo mail que la fila 2
    ["Lu", "", "+54 9 11 5555-0142", ""],
    ["Lucy", "", "11 5555-0142", "Fila 5 (mismo teléfono)"], // ya estaba marcada
  ];
  const r = calcular({ lista, conMensajes: false });
  assert.deepEqual(r.duplicados, [
    { fila: 4, otra: 2, motivo: "mismo mail" },
    { fila: 6, otra: 5, motivo: "mismo teléfono" },
  ]);
  assert.ok(r.actualizar.some((a) => a.range === "'Clientes'!D4" && a.values[0][0] === "Fila 2 (mismo mail)"));
  assert.ok(!r.actualizar.some((a) => a.range === "'Clientes'!D6"), "ya decía lo mismo");
  assert.equal(r.duplicadosAnotados, 1);
  // Sin la columna, igual se cuentan (para el Historial).
  const sinColumna = calcular({ lista: lista.map((f) => f.slice(0, 3)), conMensajes: false });
  assert.equal(sinColumna.duplicados.length, 2);
  assert.equal(sinColumna.duplicadosAnotados, 0);
});

prueba("una planilla con otras columnas no se toca", () => {
  assert.throws(() => calcular({ lista: [["Producto", "Stock"], ["Tornillos", 4]] }), /^Error: vz: La planilla de la lista de clientes tiene que estar vacía/);
});

prueba("detalle: solo se anota si hubo cambios o si se disparó a mano", () => {
  const detalle = (r, aMano = false) =>
    correr("armar-detalle.js", { nodos: { "Calcular los cambios": items(r), ...(aMano ? { "Ejecutar ahora": items({}) } : {}) } })[0].json;
  assert.deepEqual(detalle({ nuevos: 2, actualizados: 1, total: 7 }), {
    resultado: "ok",
    detalle: "Lista de clientes al día: 2 clientes nuevos y 1 cliente actualizado. En total, 7 clientes.",
    registrar: true,
  });
  assert.equal(detalle({ nuevos: 0, actualizados: 0, total: 7 }).registrar, false);
  assert.deepEqual(detalle({ nuevos: 0, actualizados: 0, total: 7 }, true), {
    resultado: "ok",
    detalle: "Tu lista de clientes ya estaba al día (7 clientes).",
    registrar: true,
  });
  const conRepetidos = detalle({ nuevos: 0, actualizados: 0, total: 7, duplicados: [{ fila: 4, otra: 2, motivo: "mismo mail" }], duplicadosAnotados: 1 });
  assert.equal(conRepetidos.registrar, true, "se anota cuando marca repetidos nuevos");
  assert.equal(
    conRepetidos.detalle,
    "Tu lista de clientes ya estaba al día (7 clientes). Hay 1 posible duplicado en la lista (filas 2 y 4: mismo mail): revisalos y juntalos a mano.",
  );
});

terminar();
