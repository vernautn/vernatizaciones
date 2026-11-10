// @incluir planillas
// @incluir bajas
// Un item por mail: las pruebas (a tu mail) y los de la campaña, con el
// nombre de cada cliente y el link de baja al final; a los que se dieron de
// baja no se les manda (cuentan como hechos). Si no queda ninguno, un item
// «nada» (el IF lo saltea).
const plan = $('Qué hacer').first().json;
const elegidos = $('Elegir los de esta vuelta').first().json;
const config = $('Datos de la configuración').first().json;
const completar = (t, nombre) =>
  String(t ?? '')
    .replace(/\{nombre\}/g, texto(nombre).split(/\s+/)[0])
    .replace(/\{empresa\}/g, config.empresa ?? '')
    .replace(/Hola\s+([:,])/g, 'Hola$1');

const mails = [
  ...elegidos.pruebas.map((p) => ({ tipo: 'prueba', clave: p.clave, quien: p.quien, para: p.para, asunto: p.asunto, texto: p.texto })),
  ...elegidos.lote
    .map((d) =>
      conBaja({
        tipo: 'campania',
        clave: d.clave,
        nombre: d.nombre || d.mail,
        para: d.mail,
        asunto: completar(plan.envio.asunto, d.nombre),
        texto: completar(plan.envio.mensaje, d.nombre),
      }),
    )
    .filter(Boolean),
];
return mails.length ? mails.map((json) => ({ json })) : [{ json: { nada: true } }];
