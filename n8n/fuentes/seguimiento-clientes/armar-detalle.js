// @incluir planillas
// @incluir tareas
// Lo que se anota en el Historial.
const { nombre, email } = $('Datos del contacto').first().json;
const { analisis, iaFallo } = $('Preparar el aviso').first().json;
const planillaFallo = $('La planilla falló').isExecuted;
const tareas = estadoTareas();

let detalle = planillaFallo
  ? `Cliente nuevo: ${nombre} (${email}). Le avisamos al vendedor y le mandamos la bienvenida, pero no pudimos guardarlo en tu planilla de clientes: revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.`
  : `Cliente nuevo: ${nombre} (${email}). Guardado en la planilla, bienvenida enviada y vendedor avisado.`;
if (analisis) detalle += ` La IA la clasificó como ${analisis.categoria.toLowerCase()}, prioridad ${analisis.prioridad}.`;
if (iaFallo) detalle += ' Esta vez la IA no pudo analizar la consulta.';
detalle += fraseTareas(tareas);

return [{ json: { resultado: planillaFallo || tareas.fallaron ? 'error' : 'ok', detalle: detalle.slice(0, 1900) } }];
