// No se pudieron anotar las tareas (el link, la pestaña o el permiso). Se sigue
// igual: lo importante ya se hizo, y el Historial lo cuenta.
const error = $input.first()?.json?.error;
return [{ json: { tareasFallaron: true, paso: $prevNode.name, error: String(error?.message ?? error ?? '') } }];
