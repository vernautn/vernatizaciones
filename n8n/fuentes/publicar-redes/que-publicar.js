// @incluir planillas
// @incluir grilla
// @incluir celdas
// Qué publicar ahora en esta red (Instagram o Facebook, según «Datos de la
// configuración») desde la planilla de publicaciones (la misma de «Contenido
// para redes con IA»):
// - publicar: las «Aprobada» de esta red (columna «Red»: Instagram, Facebook,
//   las dos o vacía) cuya fecha y hora ya llegaron (hasta 2 días atrás: las
//   más viejas no salen solas), sin «Publicada en …» todavía. Hasta 3 por
//   vuelta. Sin «Hora», a la hora de la configuración.
// - revisar: las que salen en las próximas 24 horas con link de imagen, para
//   avisar con tiempo si el link no abre una imagen.
// Los links de Drive compartidos se pasan a link de descarga directa.
const RED = { instagram: 'Instagram', facebook: 'Facebook' };
const APROBADA = ['aprobada', 'aprobado', 'programada', 'lista', 'para publicar'];
const MAX_POR_VUELTA = 3;
const config = $('Datos de la configuración').first().json;
const red = config.red === 'facebook' ? 'facebook' : 'instagram';
const nombreRed = RED[red];

const hoja = hojaDeGrilla($input.first().json, config.gid, [/publica/, /redes/, /contenido/]);
if (!hoja) throw new Error('vz: La planilla de publicaciones no tiene ninguna pestaña.');
const filas = filasDeGrilla(hoja);
const { col, nuevas } = ubicarColumnas(
  filas[0] ?? [],
  {
    fecha: ['fecha', 'dia', 'cuando'],
    hora: ['hora', 'horario'],
    red: ['red', 'redes', 'donde'],
    texto: ['texto', 'publicacion', 'copy', 'mensaje'],
    hashtags: ['hashtags', 'etiquetas'],
    link: ['link de la imagen', 'link imagen', 'url de la imagen', 'imagen (link)'],
    estado: ['estado'],
    publicada: [`publicada en ${red}`],
  },
  {
    planilla: 'publicaciones',
    obligatorias: [['fecha', '«Fecha»'], ['texto', '«Texto»'], ['estado', '«Estado»']],
    agregables: [['publicada', `Publicada en ${nombreRed}`]],
  },
);

/** «10:30», «10.30», «10 h» o la fracción del día de Sheets → minutos desde las 0. null si no se entiende. */
function minutos(v) {
  if (typeof v === 'number' && v >= 0 && v < 1) return Math.round(v * 1440);
  const m = texto(v).match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(h|hs)?$/i);
  if (!m || Number(m[1]) > 23) return null;
  return Number(m[1]) * 60 + Number(m[2] ?? 0);
}
/** El momento (ms) de una fecha y hora de Argentina (UTC−3). */
const momento = (fecha, min) => Date.parse(`${fecha}T00:00:00-03:00`) + min * 60000;

/** Link de descarga directa para los de Drive; los demás, tal cual. '' si no parece un link. */
function linkDirecto(link) {
  const t = texto(link);
  if (!/^https?:\/\//i.test(t)) return '';
  const id = t.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([\w-]{20,})/)?.[1];
  return id ? `https://drive.google.com/uc?export=download&id=${id}` : t;
}

function deEstaRed(valor) {
  const t = normalizar(valor);
  if (!t) return true;
  if (/(ambas|las dos|todas)/.test(t)) return true;
  return t.includes(red === 'instagram' ? 'instagram' : 'facebook');
}

const ahora = Date.now();
const horaPorDefecto = minutos(config.hora) ?? 600;
const candidatas = [];
for (let i = 1; i < filas.length; i++) {
  const f = filas[i];
  if (!APROBADA.includes(normalizar(f[col.estado]))) continue;
  if (col.publicada !== undefined && texto(f[col.publicada])) continue;
  if (col.red !== undefined && !deEstaRed(f[col.red])) continue;
  const fecha = fechaISO(f[col.fecha]);
  const textoPub = String(f[col.texto] ?? '').trim();
  if (!fecha || !textoPub) continue;
  const min = col.hora !== undefined ? minutos(f[col.hora]) ?? horaPorDefecto : horaPorDefecto;
  const cuando = momento(fecha, min);
  const hashtags = col.hashtags !== undefined ? texto(f[col.hashtags]) : '';
  const link = col.link !== undefined ? texto(f[col.link]) : '';
  candidatas.push({
    fila: i + 1,
    fecha,
    hora: `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`,
    cuando,
    texto: [textoPub, hashtags].filter(Boolean).join('\n\n').slice(0, red === 'instagram' ? 2200 : 60000),
    resumen: textoPub.replace(/\s+/g, ' ').slice(0, 60),
    link,
    imagen: linkDirecto(link),
    linkRaro: Boolean(link) && !linkDirecto(link),
  });
}

const publicar = candidatas
  .filter((c) => c.cuando <= ahora && c.cuando >= ahora - 2 * 86400000)
  .sort((a, b) => a.cuando - b.cuando)
  .slice(0, MAX_POR_VUELTA)
  .map((c) => ({ ...c, clave: clave('pub', red, c.fecha, huellaTexto(c.texto + c.imagen)) }));
const revisar = candidatas
  .filter((c) => c.cuando > ahora && c.cuando <= ahora + 86400000 && c.imagen)
  .slice(0, 10)
  .map((c) => ({ ...c, clave: clave('img', red, huellaTexto(c.imagen)) }));

return [
  {
    json: {
      red,
      nombreRed,
      hoja: rangoHoja(hoja.properties.title),
      columnaPublicada: col.publicada,
      tituloNuevo: nuevas.length ? nuevas[0].titulo : '',
      publicar,
      revisar,
      claves: [...publicar, ...revisar].map((c) => c.clave).join(','),
    },
  },
];
