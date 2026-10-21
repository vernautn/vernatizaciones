// La fila para la planilla de clientes, siguiendo los títulos de sus columnas.
// Si la planilla está vacía, primero los títulos. Se carga como texto tal cual
// (RAW): así, lo que alguien escriba en el formulario nunca se toma como fórmula.
const MODELO = ['Fecha', 'Nombre', 'Email', 'Teléfono', 'Mensaje'];
const ALIAS = {
  fecha: ['fecha', 'fecha y hora', 'cuando', 'dia'],
  nombre: ['nombre', 'nombre y apellido', 'cliente', 'contacto'],
  email: ['email', 'mail', 'correo', 'e-mail'],
  telefono: ['telefono', 'tel', 'celular', 'whatsapp'],
  mensaje: ['mensaje', 'consulta', 'comentario', 'comentarios'],
};
const normalizar = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
const columna = (titulo) => Object.keys(ALIAS).find((clave) => ALIAS[clave].includes(normalizar(titulo)));

const contacto = $('Datos del contacto').first().json;
const { hoja } = $('Elegir la pestaña').first().json;
const encabezados = $input.first().json.values?.[0] ?? [];

const vacia = encabezados.length === 0;
// Si los títulos no se parecen a ninguno conocido, se carga en el orden de la planilla modelo.
const titulos = vacia || encabezados.filter((t) => columna(t)).length < 2 ? MODELO : encabezados;
const fila = titulos.map((titulo) => contacto[columna(titulo)] ?? '');

return [{ json: { hoja, cuerpo: { values: vacia ? [MODELO, fila] : [fila] } } }];
