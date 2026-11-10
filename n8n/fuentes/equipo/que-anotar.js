// @incluir planillas
// Lo nuevo (lo que todavía no se avisó) y las tareas que hay que anotar en la
// planilla de pendientes: los pasos de cada ingreso y de cada egreso, uno por
// renglón de la configuración («Paso | Responsable»; el responsable es opcional).
const config = $('Datos de la configuración').first().json;
const todo = $('Qué pasa').first().json;
const nuevas = new Set($input.first().json.nuevas ?? []);
const { hoy } = todo;

const pasosDe = (t) =>
  String(t ?? '')
    .split(/\n+/)
    .map((renglon) => {
      const [paso, responsable = ''] = renglon.split('|').map((x) => x.replace(/\s+/g, ' ').trim());
      return paso ? { paso: paso.replace(/^[-•·*]\s*/, ''), responsable } : null;
    })
    .filter(Boolean)
    .slice(0, 20);
const pasosIngreso = pasosDe(config.pasosIngreso);
const pasosEgreso = pasosDe(config.pasosEgreso);

const altas = todo.altas.filter((a) => nuevas.has(a.clave));
const bajas = todo.bajas.filter((b) => nuevas.has(b.clave));
const ausencias = todo.ausencias.filter((a) => nuevas.has(a.clave));
const bienvenidas = todo.altas.filter((a) => a.mail && nuevas.has(a.claveBienvenida));

// Las tareas vencen el día del ingreso o del egreso (o hoy, si ya pasó).
const vence = (fecha) => (fecha < hoy ? hoy : fecha);
const tareas = [
  ...altas.flatMap((a) => pasosIngreso.map((p) => ({ detalle: `${p.paso} — ingreso de ${a.nombre} (${fechaTexto(a.fecha)})`, vence: vence(a.fecha), responsable: p.responsable }))),
  ...bajas.flatMap((b) => pasosEgreso.map((p) => ({ detalle: `${p.paso} — egreso de ${b.nombre} (${fechaTexto(b.fecha)})`, vence: vence(b.fecha), responsable: p.responsable }))),
];

return [
  {
    json: {
      nada: altas.length + bajas.length + ausencias.length === 0,
      altas,
      bajas,
      ausencias,
      bienvenidas,
      pasosIngreso: pasosIngreso.map((p) => p.paso + (p.responsable ? ` (${p.responsable})` : '')),
      pasosEgreso: pasosEgreso.map((p) => p.paso + (p.responsable ? ` (${p.responsable})` : '')),
      tareas,
    },
  },
];
