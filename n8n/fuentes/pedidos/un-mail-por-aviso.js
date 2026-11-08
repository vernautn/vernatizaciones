// Un item por mail que todavía no salió (según /api/n8n/nuevos): los avisos a
// los clientes, los avisos para vos («extras») y, si toca, tu resumen del día.
// Si no queda ninguno, sale un item «nada» (el IF lo saltea y la vuelta sigue
// hasta la planilla). Lo usan Seguimiento de pedidos y Cambios y devoluciones.
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const { avisos, resumen, extras = [] } = $('Qué hacer').first().json;
const mails = [...avisos, ...extras, ...(resumen ? [{ ...resumen, quien: 'vos', estado: 'resumen' }] : [])].filter((m) =>
  nuevas.has(m.clave),
);
return mails.length ? mails.map((json) => ({ json })) : [{ json: { nada: true } }];
