// Los ids de los mails encontrados (Gmail devuelve primero los más nuevos).
// Si no hay ninguno, la ejecución termina acá.
const ids = ($input.first().json.messages ?? []).map((mensaje) => mensaje.id);
return ids.length > 0 ? [{ json: { ids: ids.join(',') } }] : [];
