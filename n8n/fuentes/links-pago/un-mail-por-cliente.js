// Un item por mail, solo los que todavía no se mandaron (según
// /api/n8n/nuevos). Si no queda ninguno, sale un item «nada» (el IF lo
// saltea y la vuelta sigue hasta el Historial: puede haber pagos para contar).
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const mails = $('A quiénes escribirles').first().json.candidatos.filter((c) => nuevas.has(c.clave));
return mails.length ? mails.map((json) => ({ json })) : [{ json: { nada: true } }];
