// @incluir planillas
// @incluir tareas
// Las tareas de «Qué anotar» como filas de la planilla de pendientes, siguiendo
// los títulos de sus columnas (si está vacía, primero los del modelo).
const { tareas } = $('Qué anotar').first().json;
const { hoja } = $('Elegir la pestaña de pendientes').first().json;
const encabezados = $input.first().json.values?.[0] ?? [];
return [{ json: { hoja, cuerpo: { values: filasDeTareas(encabezados, tareas) } } }];
