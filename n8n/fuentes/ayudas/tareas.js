// --- Ayudas para anotar tareas (n8n/fuentes/ayudas/tareas.js; va después de «planillas») ---
// La planilla de pendientes es la misma que lee el Resumen diario.
const MODELO_PENDIENTES = ['Fecha', 'Detalle', 'Vence', 'Estado'];
const ALIAS_PENDIENTES = {
  fecha: ['fecha', 'dia', 'creada', 'fecha de carga'],
  detalle: ['detalle', 'descripcion', 'tarea', 'pendiente', 'concepto'],
  vence: ['vence', 'vencimiento', 'fecha limite', 'para cuando'],
  estado: ['estado'],
  responsable: ['responsable', 'asignada a', 'asignado a', 'a cargo', 'a cargo de', 'quien', 'encargado', 'encargada'],
};
// Los estados que cuentan como tarea terminada (los del Resumen diario, más «Cancelada»).
const TAREA_TERMINADA = new Set([
  'hecho', 'hecha', 'listo', 'lista', 'terminado', 'terminada', 'completado', 'completada',
  'resuelto', 'resuelta', 'cerrado', 'cerrada', 'pagado', 'pagada', 'cobrado', 'cobrada',
  'entregado', 'entregada', 'cancelado', 'cancelada', 'ok', 'si',
]);

/**
 * Las tareas se cargan «como si las escribiera el usuario» (así las fechas son
 * fechas): un texto que empiece con =, +, - o @ se tomaría como fórmula, y el
 * apóstrofo adelante lo deja como texto.
 */
const sinFormula = (v) => (typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : v);

/**
 * Las filas para la planilla de pendientes, siguiendo los títulos de sus
 * columnas. tareas: [{ detalle, vence, responsable }] (vence: AAAA-MM-DD; el
 * responsable es opcional y solo se anota si la planilla tiene esa columna). Si la planilla
 * está vacía, primero los títulos del modelo (solo si conTitulos).
 */
function filasDeTareas(encabezados, tareas, conTitulos = true) {
  const vacia = !encabezados || encabezados.length === 0;
  const col = columnas(encabezados, ALIAS_PENDIENTES);
  // Si los títulos no se parecen a ninguno conocido, se carga en el orden del modelo.
  const titulos = vacia || Object.keys(col).length < 2 ? MODELO_PENDIENTES : encabezados;
  const claveDe = (titulo) => Object.keys(ALIAS_PENDIENTES).find((c) => ALIAS_PENDIENTES[c].includes(normalizar(titulo)));
  const filas = tareas.map((t) => {
    const valores = {
      fecha: hoyISO(),
      detalle: texto(t.detalle).replace(/\s+/g, ' ').slice(0, 400),
      vence: t.vence || hoyISO(),
      estado: 'Pendiente',
      responsable: texto(t.responsable),
    };
    return titulos.map((titulo) => sinFormula(valores[claveDe(titulo)] ?? ''));
  });
  return vacia && conTitulos ? [MODELO_PENDIENTES, ...filas] : filas;
}

/** Cómo terminaron las tareas (nodos de nodosTareas en comun.mjs): cuántas se anotaron y si fallaron. */
function estadoTareas() {
  const fallaron = $('Las tareas fallaron').isExecuted;
  const anotadas = !fallaron && $('Anotar en pendientes').isExecuted ? $('Qué anotar').first().json.tareas.length : 0;
  return { anotadas, fallaron };
}

/** La frase para el Historial. */
function fraseTareas({ anotadas, fallaron }) {
  if (fallaron) {
    return ' No pudimos anotar la tarea en tu planilla de pendientes: revisá que el link esté bien, que tenga una pestaña «Pendientes» y que la cuenta de Google conectada pueda editarla.';
  }
  if (anotadas) return anotadas === 1 ? ' Tarea anotada en tu planilla de pendientes.' : ` ${anotadas} tareas anotadas en tu planilla de pendientes.`;
  return '';
}
// --- Fin de las ayudas de tareas ---
