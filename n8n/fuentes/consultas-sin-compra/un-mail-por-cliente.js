// @incluir bajas
// Un item por mail de seguimiento (los arma «Los nuevos»), sin los que se
// dieron de baja y con el link de baja al final. Si no queda ninguno, un item
// «nada» (el IF lo saltea y se sigue con las tareas y el Historial).
const mails = $('Los nuevos').first().json.mails.map(conBaja).filter(Boolean);
return mails.length ? mails.map((json) => ({ json })) : [{ json: { nada: true } }];
