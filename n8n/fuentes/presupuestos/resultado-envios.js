// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir presupuestos
// Cuáles salieron (el nodo de Gmail sigue aunque uno falle) y qué anotar en la
// planilla: los presupuestos mandados (o que ya habían salido en otra vuelta)
// pasan a «Enviado», con su N°, fecha, total y vencimiento si no tenían. Los
// que fallaron siguen en «Enviar» y se reintentan en la vuelta siguiente.
const plan = $('Qué hacer').first().json;
const hoja = plan.hoja;
const col = plan.columnas;
const hoy = hoyISO();
const mandados = new Map();
const fallidos = [];
if ($('Mandar los presupuestos').isExecuted) {
  $input.all().forEach((item, i) => {
    const mail = $('Un mail por presupuesto').itemMatching(i).json;
    if (item.json.error) fallidos.push(mail);
    else mandados.set(mail.clave, mail);
  });
}
const filtro = $('Filtrar los ya enviados');
const nuevas = new Set(filtro.isExecuted ? (filtro.first().json.nuevas ?? []).map(String) : []);

const cambios = [];
const enviados = [];
const reenviados = [];
const reparados = [];
for (const p of plan.envios) {
  const salio = mandados.has(p.clave);
  const yaHabiaSalido = filtro.isExecuted && !nuevas.has(p.clave);
  if (!salio && !yaHabiaSalido) continue;
  const anotar = (campo, valor) => cambios.push(celda(hoja, p.fila, col[campo], valor));
  anotar('estado', 'Enviado');
  anotar('enviado', hoy);
  for (const campo of ['numero', 'fecha', 'total', 'vence']) {
    if (p.anotar[campo] !== null && p.anotar[campo] !== undefined) anotar(campo, p.anotar[campo]);
  }
  if (p.limpiarComentario) anotar('comentario', '');
  const quien = `N° ${p.numero}${p.cliente ? ` (${p.cliente}, ${pesos(p.total)})` : ` (${pesos(p.total)})`}`;
  if (!salio) reparados.push(quien);
  else (p.reenvio ? reenviados : enviados).push(quien);
}
const recordados = plan.recordatorios
  .filter((p) => mandados.has(p.clave))
  .map((p) => `N° ${p.numero}${p.cliente ? ` (${p.cliente})` : ''}`);
return [
  {
    json: {
      cambios,
      enviados,
      reenviados,
      reparados,
      recordados,
      fallidos: fallidos.map((m) => `N° ${m.numero} (${m.para})`),
      claves: [...mandados.keys()].join(','),
    },
  },
];
