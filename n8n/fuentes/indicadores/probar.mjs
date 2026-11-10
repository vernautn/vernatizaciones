// Prueba el código de los nodos de «Indicadores del negocio» con datos simulados.
//   node n8n/fuentes/indicadores/probar.mjs
import assert from "node:assert/strict";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { corredor, grilla, items, prueba, terminar } from "../prueba.mjs";

const correr = corredor(dirname(fileURLToPath(import.meta.url)));
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const dia = (n) => new Date(Date.parse(`${hoy}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const corte = dia(-1);
const config = { ventas: "V", ventasGid: "", gastos: "", gastosGid: "", costos: "", costosGid: "", objetivoMensual: "", destinatarios: "vos@empresa.com", empresa: "Panadería Sol" };
const TITULOS = ["Fecha", "Cliente", "Detalle", "Monto", "Mail"];

function calcular({ ventas, gastos = null, costos = null, extra = {} }) {
  const planillas = [["ventas", { Ventas: [TITULOS, ...ventas] }], ["gastos", gastos], ["costos", costos]].filter(([, p]) => p);
  return correr("calcular.js", {
    entrada: items(...planillas.map(([, p]) => grilla(p))),
    nodos: { "Datos de la configuración": items({ ...config, ...extra }), "Planillas a leer": items(...planillas.map(([papel]) => ({ papel, id: papel }))) },
  })[0].json;
}
/** Una venta de $ 1.000 por día durante los últimos n días (hasta ayer), a «Consumidor final». */
const parejas = (n, monto = 1000) => Array.from({ length: n }, (_, i) => [dia(-1 - i), "Consumidor final", "Venta mostrador", monto, ""]);

prueba("planillas a leer: gastos y costos son opcionales", () => {
  assert.deepEqual(correr("planillas-a-leer.js", { entrada: items(config) }).map((x) => x.json), [{ papel: "ventas", id: "V" }]);
});

prueba("el mes: ventas hasta ayer, ticket, mes anterior a la misma altura y proyección", () => {
  const r = calcular({ ventas: [...parejas(90), [hoy, "Consumidor final", "Venta de hoy (no cuenta)", 999999, ""]] });
  const { mes, ayer, porDia, porMes } = r.indicadores;
  const diaDelMes = Number(corte.slice(8, 10));
  const diasDelMes = new Date(Date.UTC(Number(corte.slice(0, 4)), Number(corte.slice(5, 7)), 0)).getUTCDate();
  assert.equal(r.indicadores.corte, corte);
  assert.equal(mes.clave, corte.slice(0, 7));
  assert.deepEqual([mes.ventas, mes.cantidad, mes.ticket, mes.dia, mes.dias], [diaDelMes * 1000, diaDelMes, 1000, diaDelMes, diasDelMes]);
  // Vendiendo lo mismo todos los días: igual que el mes anterior a la misma altura, y el mes cierra en días × 1.000.
  const diasAnterior = new Date(Date.UTC(Number(corte.slice(0, 4)), Number(corte.slice(5, 7)) - 1, 0)).getUTCDate();
  assert.equal(mes.anteriorMismaAltura, Math.min(diaDelMes, diasAnterior) * 1000);
  assert.equal(mes.proyeccion, diasDelMes * 1000);
  assert.deepEqual([ayer.ventas, ayer.habitual, ayer.anomalia], [1000, 1000, ""]);
  assert.equal(porDia.length, 30);
  assert.deepEqual(porDia.at(-1), { fecha: corte, ventas: 1000 });
  assert.equal(porMes.length, 12);
  assert.equal(porMes.at(-1).mes, corte.slice(0, 7));
  assert.equal(porMes.at(-1).gastos, null);
  assert.equal(r.ventas, 90);
  assert.equal(r.ids, "");
  assert.equal(r.indicadores.objetivo, null);
  assert.equal(r.indicadores.resultado, null);
});

prueba("ayer fue un día raro: aviso (una vez por día); con poca historia, no", () => {
  const baja = calcular({ ventas: [[corte, "Consumidor final", "", 300, ""], ...parejas(90).slice(1)] });
  assert.equal(baja.indicadores.ayer.anomalia, "baja");
  assert.equal(baja.avisos.length, 1);
  assert.match(baja.avisos[0].asunto, /^Ayer vendiste mucho menos que un \S+ normal$/);
  assert.match(baja.avisos[0].texto, /vendiste \$ 300\. Un \S+ solés vender \$ 1\.000 \(el promedio de los últimos 8\): fue menos de la mitad\./);
  assert.equal(baja.ids, `anomalia-${corte.replaceAll("-", "_")}`);
  const alta = calcular({ ventas: [[corte, "Consumidor final", "", 2500, ""], ...parejas(90).slice(1)] });
  assert.equal(alta.indicadores.ayer.anomalia, "alta");
  assert.match(alta.avisos[0].texto, /fue más del doble/);
  // Con menos de 4 semanas de ventas no hay con qué comparar (ni proyección).
  const nueva = calcular({ ventas: [[corte, "Consumidor final", "", 50, ""], ...parejas(10).slice(1)] });
  assert.deepEqual([nueva.indicadores.ayer.anomalia, nueva.indicadores.ayer.habitual, nueva.indicadores.mes.proyeccion], ["", null, null]);
  // Un día en el que nunca vendés (el promedio es 0) no es raro.
  const sinVentas = calcular({ ventas: [[dia(-40), "Consumidor final", "", 100, ""]] });
  assert.equal(sinVentas.indicadores.ayer.anomalia, "");
});

prueba("objetivo del mes: avance, ritmo y aviso al llegar", () => {
  const diaDelMes = Number(corte.slice(8, 10));
  const diasDelMes = new Date(Date.UTC(Number(corte.slice(0, 4)), Number(corte.slice(5, 7)), 0)).getUTCDate();
  // El objetivo es justo lo que se vende a $ 1.000 por día: va al ritmo.
  const r = calcular({ ventas: parejas(90), extra: { objetivoMensual: String(diasDelMes * 1000) } });
  const o = r.indicadores.objetivo;
  assert.equal(o.monto, diasDelMes * 1000);
  assert.equal(o.ritmo, 0);
  assert.equal(o.falta, (diasDelMes - diaDelMes) * 1000);
  if (diasDelMes > diaDelMes) assert.equal(o.porDia, 1000);
  // Con un objetivo ya superado, llega el aviso (una vez por mes).
  const llego = calcular({ ventas: parejas(90), extra: { objetivoMensual: "500" } });
  assert.equal(llego.indicadores.objetivo.falta, 0);
  assert.equal(llego.avisos.at(-1).clave, `objetivo-${corte.slice(0, 7).replace("-", "_")}`);
  assert.match(llego.avisos.at(-1).asunto, /^Llegaste al objetivo de \S+$/);
});

prueba("resultado: ventas menos gastos del mes; con costos, lo que deja lo vendido", () => {
  const r = calcular({
    ventas: [[corte, "Ana López", "2 x Silla de roble", 100000, "ana@mail.com"], [corte, "Consumidor final", "Cosas varias", 20000, ""]],
    gastos: { Gastos: [["Fecha de carga", "Proveedor", "Fecha", "Monto"], [corte, "Molinos", corte, 30000], [corte, "Luz", "", 5000], [dia(-400), "Viejo", dia(-400), 99999]] },
    costos: { Stock: [["Producto", "Stock", "Costo"], ["Silla de roble", 10, 30000]] },
  });
  assert.deepEqual(r.indicadores.resultado, { gastos: 35000, resultado: 85000, margen: 70.8, costoVendido: 60000, gananciaBruta: 40000, cobertura: 83.3 });
  assert.equal(r.indicadores.porMes.at(-1).gastos, 35000);
  // A Ana le reconocimos todos los productos: sabemos cuánto dejó.
  assert.deepEqual(r.indicadores.clientes.top, [{ nombre: "Ana López", ventas: 100000, compras: 1, margen: 40000 }]);
  assert.throws(
    () => calcular({ ventas: parejas(3), costos: { Stock: [["Producto", "Stock"], ["x", 1]] } }),
    /vz: La planilla de costos necesita las columnas «Producto» y «Costo»/,
  );
});

prueba("clientes: los que más compran, nuevos, los que vuelven y la retención", () => {
  const venta = (n, cliente, monto) => [dia(n), cliente, "", monto, `${cliente.toLowerCase().replace(/\s/g, "")}@mail.com`];
  const ventas = [
    // Seis clientes compraron hace 4 meses; tres volvieron en los últimos 90 días.
    ...["Ana", "Beto", "Caro", "Dani", "Eva", "Fede"].map((c) => venta(-120, c, 1000)),
    venta(-30, "Ana", 5000), venta(-20, "Beto", 2000), venta(-1, "Caro", 3000),
    venta(-1, "Gabi", 800),
    [dia(-1), "Consumidor final", "", 4000, ""],
  ];
  const { clientes } = calcular({ ventas }).indicadores;
  assert.equal(clientes.retencion, 50);
  assert.equal(clientes.baseRetencion, 6);
  assert.equal(clientes.recompra, 42.9); // 3 de 7 compraron más de una vez
  assert.equal(clientes.activos, 4);
  assert.deepEqual(clientes.top.slice(0, 3).map((c) => [c.nombre, c.ventas, c.compras, c.margen]), [["Ana", 6000, 2, null], ["Caro", 4000, 2, null], ["Beto", 3000, 2, null]]);
  // Las ventas de mostrador no son de ningún cliente.
  assert.ok(clientes.identificadas < 100);
  assert.ok(!clientes.top.some((c) => /consumidor/i.test(c.nombre)));
});

prueba("sin «Fecha» o «Monto», un error claro; planilla vacía, todo en cero", () => {
  assert.throws(
    () => correr("calcular.js", { entrada: items(grilla({ Ventas: [["Cliente", "Detalle"]] })), nodos: { "Datos de la configuración": items(config), "Planillas a leer": items({ papel: "ventas", id: "V" }) } }),
    /vz: En tu planilla de ventas falta «Fecha» y «Monto»/,
  );
  const vacia = calcular({ ventas: [] });
  assert.deepEqual([vacia.indicadores.mes.ventas, vacia.indicadores.mes.ticket, vacia.indicadores.clientes.top.length, vacia.ids], [0, null, 0, ""]);
});

// --- El aviso y el Historial ---
const calculado = calcular({ ventas: [[corte, "Consumidor final", "", 300, ""], ...parejas(90).slice(1)] });
prueba("aviso: solo lo que no se mandó", () => {
  const aviso = (nuevas) => correr("armar-aviso.js", { entrada: items({ nuevas }), nodos: { Calcular: items(calculado), "Datos de la configuración": items(config) } })[0].json;
  const a = aviso(calculado.ids.split(","));
  assert.equal(a.asunto, calculado.avisos[0].asunto);
  assert.match(a.texto, /^Hola:\n\nAyer \(.+\) vendiste \$ 300\..+\n\nLos números completos están en «Indicadores», en tu panel\.\n\nPanadería Sol$/s);
  assert.deepEqual(aviso([]), { nada: true, claves: "" });
});
prueba("detalle: guardado, aviso y fallas", () => {
  const detalle = (nodos) => correr("armar-detalle.js", { nodos: { Calcular: items(calculado), ...nodos } })[0].json;
  const bien = detalle({ "Guardar los indicadores": items({ ok: true }) });
  assert.equal(bien.resultado, "ok");
  assert.match(bien.detalle, /^Números al día \(90 ventas en tu planilla\): en \S+ llevás \$ [\d.]+ y cerrarías en \$ [\d.]+\.$/);
  const conAviso = detalle({ "Guardar los indicadores": items({ ok: true }), "Armar el aviso": items({ nada: false, cantidad: 1, asunto: "Ayer vendiste mucho menos que un lunes normal", claves: "anomalia-1" }), Avisarte: items({ id: 1 }) });
  assert.match(conAviso.detalle, /Te avisamos: ayer vendiste mucho menos que un lunes normal\.$/);
  assert.equal(conAviso.claves, "anomalia-1");
  const mal = detalle({ "Guardar los indicadores": items({ error: { message: "ECONNREFUSED" } }), "Armar el aviso": items({ nada: false, cantidad: 1, asunto: "X", claves: "a" }), Avisarte: items({ error: {} }) });
  assert.deepEqual([mal.resultado, mal.claves], ["error", ""]);
  assert.match(mal.detalle, /no pudimos guardarlos para mostrarlos en el panel.*No pudimos mandarte el aviso por mail/);
});

terminar();
