// Un item por mail de seguimiento (los arma «Los nuevos»).
return $('Los nuevos')
  .first()
  .json.mails.map((m) => ({ json: m }));
