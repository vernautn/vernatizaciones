// Las imágenes de las publicaciones de las próximas 24 horas que todavía no se
// revisaron (o cuyo link cambió): una por item. Si no hay, esta rama termina.
const nuevas = new Set(($('Filtrar los ya hechos').first().json.nuevas ?? []).map(String));
return $('Qué publicar')
  .first()
  .json.revisar.filter((c) => nuevas.has(c.clave))
  .map((json) => ({ json }));
