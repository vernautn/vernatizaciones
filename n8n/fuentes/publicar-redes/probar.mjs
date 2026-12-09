// Prueba el código de los nodos Code con una planilla de publicaciones simulada.
//   node n8n/fuentes/publicar-redes/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const ZONA = "America/Argentina/Buenos_Aires";
const fechaAR = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date(ms));
const horaAR = (ms) => new Intl.DateTimeFormat("en-GB", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms));
const HORA = 3600000;
const hace = (h) => Date.now() - h * HORA;

const config = (red) => ({ red, planilla: "P", gid: "", hora: "10:00", emailAviso: "yo@empresa.com", empresa: "Muebles Sur" });
const fila = (ms, red, texto, link = "", estado = "Aprobada", extra = []) => [fechaAR(ms), horaAR(ms), red, texto, "#muebles", link, estado, ...extra];
const TITULOS = ["Fecha", "Hora", "Red", "Texto", "Hashtags", "Link de la imagen", "Estado"];

const plan = (red, filas, titulos = TITULOS) =>
  correr("que-publicar.js", { entrada: items(grilla({ Publicaciones: [titulos, ...filas] })), nodos: { "Datos de la configuración": items(config(red)) } })[0].json;

const FILAS = [
  fila(hace(1), "Instagram", "Llegaron las sillas", "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view?usp=sharing"),
  fila(hace(2), "Las dos", "Promo de mesas", "https://mi-tienda.com/mesa.jpg"),
  fila(hace(3), "Facebook", "Solo en Facebook"),
  fila(hace(1), "Instagram", "Sin imagen"),
  fila(hace(1), "Instagram", "Borrador", "https://x.com/a.jpg", "Borrador"),
  fila(hace(60), "Instagram", "Muy vieja", "https://x.com/v.jpg"),
  fila(Date.now() + 5 * HORA, "Instagram", "Mañana temprano", "https://x.com/m.jpg"),
  fila(Date.now() + 30 * HORA, "Instagram", "Pasado mañana", "https://x.com/p.jpg"),
];

prueba("qué publicar en Instagram: aprobadas de esta red, ya en hora y no muy viejas", () => {
  const p = plan("instagram", FILAS);
  assert.equal(p.red, "instagram");
  assert.equal(p.columnaPublicada, 7);
  assert.equal(p.tituloNuevo, "Publicada en Instagram");
  // Hasta 3, de la más vieja a la más nueva.
  assert.deepEqual(p.publicar.map((c) => c.resumen), ["Promo de mesas", "Llegaron las sillas", "Sin imagen"]);
  const sillas = p.publicar.find((c) => c.resumen === "Llegaron las sillas");
  assert.equal(sillas.imagen, "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUvWxYz012345");
  assert.equal(sillas.texto, "Llegaron las sillas\n\n#muebles");
  assert.equal(sillas.fila, 2);
  assert.match(sillas.clave, /^pub-instagram-/);
  // Revisar: solo las de las próximas 24 horas con link.
  assert.deepEqual(p.revisar.map((c) => c.resumen), ["Mañana temprano"]);
  assert.match(p.revisar[0].clave, /^img-instagram-/);
  assert.equal(p.claves.split(",").length, 4);
});

prueba("Facebook: las suyas y las de las dos redes; sin «Hora» usa la de la configuración", () => {
  const p = plan("facebook", FILAS);
  assert.deepEqual(p.publicar.map((c) => c.resumen), ["Solo en Facebook", "Promo de mesas"]);
  assert.equal(p.tituloNuevo, "Publicada en Facebook");
  const sinHora = plan("facebook", [[fechaAR(hace(24)), "Facebook", "Ayer a las 10", "Aprobada"]], ["Fecha", "Red", "Texto", "Estado"]);
  assert.equal(sinHora.publicar[0]?.hora, "10:00");
  // Ya publicada en esta red: no se repite.
  const yaPublicada = plan("facebook", [fila(hace(1), "Facebook", "Ya salió", "", "Aprobada", ["2026-11-14 10:00"])], [...TITULOS, "Publicada en Facebook"]);
  assert.equal(yaPublicada.publicar.length, 0);
  assert.equal(yaPublicada.tituloNuevo, "");
  assert.throws(() => plan("facebook", [], ["Fecha", "Red"]), /vz: A la planilla de publicaciones le falta «Texto» y «Estado»/);
});

const despues = (red, filas, nuevasTodas = true) => {
  const p = plan(red, filas);
  const nuevas = nuevasTodas ? p.claves.split(",") : [];
  const nodos = { "Qué publicar": items(p), "Filtrar los ya hechos": items({ nuevas }) };
  return { p, nodos };
};

prueba("para publicar e imágenes a revisar: solo lo nuevo; en Instagram no va lo que no tiene imagen", () => {
  const { nodos } = despues("instagram", FILAS);
  assert.deepEqual(correr("para-publicar.js", { nodos }).map((i) => i.json.resumen), ["Promo de mesas", "Llegaron las sillas"]);
  assert.deepEqual(correr("imagenes-a-revisar.js", { nodos }).map((i) => i.json.resumen), ["Mañana temprano"]);
  const nada = despues("instagram", FILAS, false).nodos;
  assert.deepEqual(correr("para-publicar.js", { nodos: nada }).map((i) => i.json), [{ nada: true }]);
  assert.equal(correr("imagenes-a-revisar.js", { nodos: nada }).length, 0);
});

prueba("resultado: anota las publicadas, avisa las que fallaron, sin imagen e imágenes que no abren", () => {
  const { p, nodos } = despues("instagram", FILAS);
  const salen = correr("para-publicar.js", { nodos });
  const revisar = correr("imagenes-a-revisar.js", { nodos });
  const r = correr("resultado.js", {
    nodos: {
      ...nodos,
      "Para publicar": salen,
      "Crear la publicación": items({ id: "c1" }, { error: { message: "Only photo or video can be accepted as media type (#9004)" } }),
      Publicar: items({ id: "m1" }, { error: { message: "creation_id inválido" } }),
      "Imágenes a revisar": revisar,
      "Revisar la imagen": items({ statusCode: 200, headers: { "content-type": "text/html; charset=utf-8" } }),
    },
  })[0].json;
  assert.equal(r.resultado, "error");
  assert.equal(r.escribir.data.length, 2);
  assert.deepEqual(r.escribir.data[0], { range: "'Publicaciones'!H1", values: [["Publicada en Instagram"]] });
  assert.equal(r.escribir.data[1].range, "'Publicaciones'!H3");
  assert.match(r.escribir.data[1].values[0][0], /^\d{4}-\d\d-\d\d \d\d:\d\d$/);
  assert.equal(r.detalle, "Publicamos en Instagram «Promo de mesas». 2 publicaciones no salieron: te avisamos por mail. 1 imagen de las próximas publicaciones no abre: te avisamos por mail.");
  assert.match(r.texto, /«Llegaron las sillas»: Instagram no pudo abrir la imagen/);
  assert.match(r.texto, /«Sin imagen»: Instagram no permite publicar sin imagen/);
  assert.match(r.texto, /«Mañana temprano»: https:\/\/x\.com\/m\.jpg/);
  assert.match(r.texto, /Además publicamos una sin problemas/);
  assert.equal(r.claves.split(",").length, 4);
  assert.equal(r.avisar, true);
  assert.equal(p.publicar.length, 3);
});

prueba("resultado sin nada que hacer y Facebook sin imagen que sale bien", () => {
  const nada = despues("instagram", FILAS, false).nodos;
  const vacio = correr("resultado.js", { nodos: { ...nada, "Para publicar": items({ nada: true }) } })[0].json;
  assert.equal(vacio.hayNovedades, false);
  assert.equal(vacio.escribir, null);

  const { nodos } = despues("facebook", [fila(hace(1), "Facebook", "Hola Facebook")]);
  const fb = correr("resultado.js", {
    nodos: { ...nodos, "Para publicar": correr("para-publicar.js", { nodos }), Publicar: items({ id: "123_456" }) },
  })[0].json;
  assert.equal(fb.resultado, "ok");
  assert.equal(fb.avisar, false);
  assert.equal(fb.detalle, "Publicamos en Facebook «Hola Facebook».");
  const permiso = correr("resultado.js", {
    nodos: { ...nodos, "Para publicar": correr("para-publicar.js", { nodos }), Publicar: items({ error: { message: "(#200) The user hasn't authorized the application to perform this action" } }) },
  })[0].json;
  assert.match(permiso.texto, /falta el permiso de publicar: volvé a conectar Facebook en Conexiones/);
  const token = correr("resultado.js", {
    nodos: {
      ...nodos,
      "Para publicar": correr("para-publicar.js", { nodos }),
      Publicar: items({ error: { message: '400 - {"error":{"message":"Invalid OAuth access token","type":"OAuthException","code":190}}' } }),
    },
  })[0].json;
  assert.match(token.texto, /la conexión con Facebook dejó de andar: volvé a conectarla en Conexiones/);
  assert.equal(token.cuentaVencida, "messenger");
  assert.equal(permiso.cuentaVencida, "");
});

terminar();
