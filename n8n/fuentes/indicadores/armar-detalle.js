// @incluir planillas
// Lo que se anota en el Historial. Las claves de los avisos se marcan solo si
// el mail salió (si no, mañana se vuelve a avisar).
const { indicadores, ventas } = $('Calcular').first().json;
const fallo = (nodo) => $(nodo).isExecuted && Boolean($(nodo).first().json.error);
const aviso = $('Armar el aviso').isExecuted ? $('Armar el aviso').first().json : { nada: true };
const errores = [];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mes = MESES[Number(indicadores.mes.clave.slice(5, 7)) - 1];

const partes = [];
if (fallo('Guardar los indicadores') || $('Guardar los indicadores').first().json.ok !== true) {
  errores.push('Calculamos tus números, pero no pudimos guardarlos para mostrarlos en el panel: lo volvemos a intentar mañana.');
} else {
  partes.push(`Números al día (${plural(ventas, 'venta', 'ventas')} en tu planilla): en ${mes} llevás ${pesos(indicadores.mes.ventas)}${indicadores.mes.proyeccion !== null ? ` y cerrarías en ${pesos(indicadores.mes.proyeccion)}` : ''}.`);
}
let claves = '';
if (!aviso.nada) {
  if (fallo('Avisarte')) errores.push('No pudimos mandarte el aviso por mail: lo volvemos a intentar mañana.');
  else {
    partes.push(aviso.cantidad === 1 ? `Te avisamos: ${aviso.asunto.charAt(0).toLowerCase()}${aviso.asunto.slice(1)}.` : `Te mandamos ${aviso.cantidad} avisos.`);
    claves = aviso.claves;
  }
}
return [{ json: { resultado: errores.length ? 'error' : 'ok', detalle: [...partes, ...errores].join(' ').slice(0, 1900), claves } }];
