// Los mails de un cambio de turno (cancelado o cambiado de horario): al
// cliente, para vos y a la lista de espera (sin los que ya recibieron el aviso
// de ese horario, según /api/n8n/nuevos). Si no hay ninguno, sale un item
// «nada» (el IF lo saltea y se anota igual en el Historial).
const b = $('Buscar el turno').first().json;
const filtro = $('Filtrar los ya avisados');
const nuevas = new Set(filtro.isExecuted ? (filtro.first().json.nuevas ?? []).map(String) : []);
const mails = b.mails.filter((m) => m.tipo !== 'espera' || nuevas.has(m.clave));
return mails.length ? mails.map((json) => ({ json })) : [{ json: { nada: true } }];
