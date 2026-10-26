// Un item por mail, solo para los que todavía no se mandaron (cada uno tiene
// su clave en «A quiénes escribirles»). Si ya se mandaron todos, termina acá.
// Lo comparten las automatizaciones que escriben a clientes (n8n/fuentes/mails-a-clientes).
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
return $('A quiénes escribirles')
  .first()
  .json.candidatos.filter((c) => nuevas.has(c.clave))
  .map((c) => ({ json: c }));
