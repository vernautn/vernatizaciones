// @incluir bajas
// Un item por mail, solo para los que todavía no se mandaron (cada uno tiene
// su clave en «A quiénes escribirles»). En los mails promocionales, sin los
// que se dieron de baja y con el link de baja al final. Si no queda ninguno,
// termina acá. Lo comparten las automatizaciones que escriben a clientes
// (n8n/fuentes/mails-a-clientes).
const nuevas = new Set(($('Filtrar los ya enviados').first().json.nuevas ?? []).map(String));
return $('A quiénes escribirles')
  .first()
  .json.candidatos.filter((c) => nuevas.has(c.clave))
  .map(conBaja)
  .filter(Boolean)
  .map((c) => ({ json: c }));
