// @incluir planillas
// Los que todavía no se avisaron (respuesta de /api/n8n/nuevos), la lista para
// el vendedor y, si la empresa cargó un mensaje, un mail de seguimiento para
// cada uno.
const config = $('Datos de la configuración').first().json;
const plan = $('A quiénes seguir').first().json;
const nuevas = new Set(($input.first().json.nuevas ?? []).map(String));
const nuevos = plan.candidatos.filter((c) => nuevas.has(c.clave)).slice(0, 50);

const corto = (t) => (t.length > 100 ? t.slice(0, 97) + '…' : t);
const linea = (c) =>
  `• ${c.nombre || c.mail} — ${[c.mail, c.telefono].filter(Boolean).join(', ')}. ` +
  `Consultó el ${fechaTexto(c.fecha)} (hace ${plural(c.dias, 'día', 'días')})${c.mensaje ? `: «${corto(c.mensaje)}»` : '.'}`;
const mensaje = texto(config.texto);
const aviso = {
  asunto:
    nuevos.length === 1
      ? `${nuevos[0].nombre || 'Un contacto'} consultó y todavía no compró`
      : `${nuevos.length} contactos consultaron y todavía no compraron`,
  texto: [
    `${nuevos.length === 1 ? 'Esta persona consultó' : 'Estas personas consultaron'} hace ${plural(plan.dias, 'día', 'días')} o más y no ${nuevos.length === 1 ? 'aparece' : 'aparecen'} en tu planilla de ventas:`,
    '',
    ...nuevos.map(linea),
    '',
    mensaje
      ? `${nuevos.length === 1 ? 'Le mandamos' : 'Les mandamos'} tu mensaje de seguimiento. Igual, un llamado o un mensaje tuyo suele ayudar a cerrar la venta.`
      : `Un llamado o un mensaje para saber si ${nuevos.length === 1 ? 'le' : 'les'} quedó alguna duda suele ayudar a cerrar la venta.`,
  ].join('\n'),
};

const completar = (t, nombre) =>
  String(t ?? '')
    .replace(/\{nombre\}/g, nombre)
    .replace(/\{empresa\}/g, config.empresa ?? '');
const mails = mensaje
  ? nuevos.map((c) => {
      const nombre = (c.nombre || '').split(/\s+/)[0] || 'hola';
      return { para: c.mail, nombre: c.nombre || c.mail, asunto: completar(config.asunto, nombre), texto: completar(mensaje, nombre) };
    })
  : [];

return [{ json: { nuevos, aviso, mails, claves: nuevos.map((c) => c.clave).join(',') } }];
