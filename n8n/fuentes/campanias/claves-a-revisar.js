// Un item por consulta a la web (/api/n8n/nuevos acepta 450 claves por vez):
// el nodo siguiente corre una vez por cada uno.
return $('Qué hacer')
  .first()
  .json.lotes.map((claves) => ({ json: { claves } }));
