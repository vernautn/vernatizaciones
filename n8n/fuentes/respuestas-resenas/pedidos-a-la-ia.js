// Un item por reseña (el nodo de la IA corre una vez por cada uno).
return $('Qué hacer')
  .first()
  .json.pendientes.map((p) => ({ json: p }));
