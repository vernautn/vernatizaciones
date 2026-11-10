// @incluir planillas
// El mail de bienvenida para quien entra (si escribiste el texto y la persona
// tiene mail en la planilla). Una vez por persona.
const config = $('Datos de la configuración').first().json;
const { bienvenidas } = $('Qué anotar').first().json;
const plantilla = texto(config.bienvenida);
if (!plantilla || bienvenidas.length === 0) return [{ json: { nada: true } }];

const empresa = config.empresa ?? '';
const completar = (t, v) => String(t).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
return bienvenidas.map((a) => {
  const valores = { nombre: a.nombre.split(' ')[0], fecha: fechaTexto(a.fecha), puesto: a.puesto, empresa };
  return {
    json: {
      para: a.mail,
      asunto: `Te damos la bienvenida${empresa ? ` a ${empresa}` : ''}`,
      texto: completar(plantilla, valores),
      clave: a.claveBienvenida,
      nombre: a.nombre,
    },
  };
});
