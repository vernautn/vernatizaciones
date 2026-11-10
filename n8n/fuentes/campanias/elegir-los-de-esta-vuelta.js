// Los mails de esta vuelta: las pruebas que todavía no salieron y, de la
// campaña que se está enviando, los destinatarios que todavía no la
// recibieron (según la web), hasta lo que se manda por vuelta y lo que queda
// del tope del día.
const plan = $('Qué hacer').first().json;
const config = $('Datos de la configuración').first().json;
const nuevas = new Set($('Filtrar los ya hechos').all().flatMap((i) => (i.json.nuevas ?? []).map(String)));
const porVuelta = Math.min(100, Math.max(1, Math.round(Number(config.porVuelta) || 25)));
const porDia = Math.min(2000, Math.max(1, Math.round(Number(config.porDia) || 300)));

const pruebas = plan.pruebas.filter((p) => nuevas.has(p.clave));
let lote = [];
let pendientes = 0;
let topeDelDia = false;
if (plan.envio) {
  const faltan = plan.envio.audiencia.filter((d) => nuevas.has(d.clave));
  const cupo = Math.max(0, Math.min(porVuelta, porDia - plan.envio.enviadosHoy));
  topeDelDia = cupo < porVuelta && faltan.length > cupo;
  lote = faltan.slice(0, cupo);
  pendientes = faltan.length;
}
return [{ json: { pruebas, lote, pendientes, topeDelDia, porVuelta, porDia } }];
