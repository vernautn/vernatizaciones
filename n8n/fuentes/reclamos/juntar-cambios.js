// @incluir planillas
// @incluir celdas
// Todo lo que se anota en la planilla de reclamos en esta vuelta, en un solo
// pedido (values:batchUpdate): N° y estado de las filas que no los tenían, los
// estados que no llevan aviso, los avisos que salieron (o ya habían salido en
// otra vuelta) y, al final, los reclamos nuevos que todavía no estaban (según
// la web), cada uno con su N°. La primera vez, también los títulos de las
// columnas que faltaban.
const plan = $('Qué hacer').first().json;
const r = $('Resultado de los envíos').first().json;
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
const filtro = $('Filtrar los ya hechos');
const nuevas = new Set(filtro.isExecuted ? (filtro.first().json.nuevas ?? []).map(String) : []);
const salieron = new Set(r.enviados.map((m) => m.clave));
const data = [...plan.cambios];
for (const a of plan.avisos) {
  const yaHabiaSalido = filtro.isExecuted && !nuevas.has(a.clave);
  if (!salieron.has(a.clave) && !yaHabiaSalido) continue;
  data.push(celda(plan.hoja, a.fila, plan.columnas.ultimoAviso, a.estado), celda(plan.hoja, a.fila, plan.columnas.ultimoCambio, hoy));
}
let fila = plan.ultimaFila;
let ultimoNumero = plan.ultimoN;
const agregados = [];
for (const nuevo of plan.nuevos) {
  if (!nuevas.has(nuevo.clave)) continue;
  fila++;
  ultimoNumero++;
  const valores = { ...nuevo.valores, numero: String(ultimoNumero), estado: 'Nuevo' };
  for (const [campo, valor] of Object.entries(valores)) data.push(celda(plan.hoja, fila, plan.columnas[campo], valor));
  agregados.push({ clave: nuevo.clave, numero: ultimoNumero, origen: nuevo.origen });
}
const todo = data.length ? [...plan.nuevas, ...data] : [];
return [
  {
    json: {
      hayQueAnotar: todo.length > 0,
      cuerpo: { valueInputOption: 'USER_ENTERED', data: todo },
      agregados,
    },
  },
];
