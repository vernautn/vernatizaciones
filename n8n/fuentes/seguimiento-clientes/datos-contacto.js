// Los datos que llegaron del formulario (la web ya los validó) y los dos mails
// armados: el aviso al vendedor y la bienvenida al contacto. La entrada de este
// nodo es la configuración: el contacto se lee del webhook.
const { body = {} } = $('Nuevo contacto').first().json;
const config = $input.first().json;

const linea = (valor, maximo) => String(valor ?? '').replace(/\s+/g, ' ').trim().slice(0, maximo);
const nombre = linea(body.nombre, 120);
const email = linea(body.email, 200);
const telefono = linea(body.telefono, 40);
const mensaje = String(body.mensaje ?? '').trim().slice(0, 3000);
if (!nombre || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('vz: Llegó un contacto sin nombre o sin un mail válido, y no se pudo guardar.');
}

const empresa = String(config.empresa ?? '');
const completar = (texto) => String(texto ?? '').replace(/\{nombre\}/g, nombre).replace(/\{empresa\}/g, empresa);
const fecha = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Argentina/Buenos_Aires',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
}).format(new Date());

const aviso = [
  'Llegó un cliente nuevo desde el formulario de tu web:',
  '',
  `Nombre: ${nombre}`,
  `Mail: ${email}`,
  `Teléfono: ${telefono || '(no lo dejó)'}`,
  'Mensaje:',
  mensaje || '(sin mensaje)',
  '',
  'Respondé este mail para escribirle directamente.',
].join('\n');

return [
  {
    json: {
      nombre,
      email,
      telefono,
      mensaje,
      fecha,
      asuntoAviso: `Cliente nuevo: ${nombre}`,
      aviso,
      asuntoBienvenida: completar(config.asunto),
      bienvenida: completar(config.texto),
    },
  },
];
