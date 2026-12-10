// @incluir planillas
// @incluir celdas
// @incluir meta
// Cómo salió la vuelta: qué se publicó (se anota «Publicada en …» en la
// planilla), qué falló, qué imágenes no abren y lo que va al Historial y al
// mail. Los items de «Publicar» y de «Revisar la imagen» se emparejan por
// orden con los que entraron. Todo lo procesado se marca (una sola vez):
// para reintentar una que falló, se cambia su texto o su imagen.
const plan = $('Qué publicar').first().json;
const nuevas = new Set(($('Filtrar los ya hechos').first().json.nuevas ?? []).map(String));
const red = plan.nombreRed;
/** La salida de un paso, o [] si no corrió. Los pasos que no existen en esta red (en Facebook no hay
 * «Crear la publicación») hacen fallar a n8n con solo nombrarlos: por eso el try. */
const salidaDe = (paso) => {
  try {
    return $(paso).isExecuted ? $(paso).all().map((i) => i.json) : [];
  } catch {
    return [];
  }
};

const salieron = $('Para publicar').all().map((i) => i.json).filter((p) => !p.nada);
const creadas = salidaDe('Crear la publicación');
const publicadas = salidaDe('Publicar');
const sinImagen = plan.publicar.filter((c) => nuevas.has(c.clave) && plan.red === 'instagram' && !c.imagen);

let vencida = false;
const mensajeDe = (r) => {
  const e = r?.error;
  if (!e) return '';
  const meta = e.description || e.message || '';
  if (permisoDeMetaVencido(e)) {
    vencida = true;
    return `la conexión con ${red} dejó de andar: volvé a conectarla en Conexiones`;
  }
  if (/permission|permiso|\(#10\)|\(#200\)/i.test(meta)) return `falta el permiso de publicar: volvé a conectar ${red} en Conexiones y aceptá todos los permisos`;
  if (/image|imagen|media|url/i.test(meta)) return `${red} no pudo abrir la imagen (revisá que el link sea público y de una foto JPG o PNG)`;
  return `${red} respondió con un error`;
};

const ok = [];
const fallidas = [];
salieron.forEach((p, i) => {
  const r = publicadas[i];
  const error = mensajeDe(creadas[i]) || mensajeDe(r) || (r && (r.id || r.post_id) ? '' : `${red} no confirmó la publicación`);
  if (error) fallidas.push({ ...p, error });
  else ok.push(p);
});
for (const p of sinImagen) fallidas.push({ ...p, error: p.linkRaro ? 'el link de la imagen no es un link (tiene que empezar con https://)' : 'Instagram no permite publicar sin imagen: poné el link en «Link de la imagen»' });

const revisadas = salidaDe('Imágenes a revisar');
const respuestas = salidaDe('Revisar la imagen');
const imagenesMal = revisadas.filter((c, i) => {
  const r = respuestas[i] ?? {};
  const tipo = String(r.headers?.['content-type'] ?? '');
  return r.error || Number(r.statusCode) >= 400 || !tipo.startsWith('image/');
});

const ahora = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
  .formatToParts(new Date())
  .reduce((o, x) => ({ ...o, [x.type]: x.value }), {});
const sello = `${ahora.year}-${ahora.month}-${ahora.day} ${ahora.hour}:${ahora.minute}`;
const data = ok.map((p) => celda(plan.hoja, p.fila, plan.columnaPublicada, sello));
if (data.length && plan.tituloNuevo) data.unshift(celda(plan.hoja, 1, plan.columnaPublicada, plan.tituloNuevo));

const cuando = (p) => `${p.fecha.split('-').reverse().join('/')} ${p.hora}`;
const partes = [];
if (ok.length) partes.push(`Publicamos en ${red} ${ok.length === 1 ? `«${ok[0].resumen}»` : `${ok.length} publicaciones`}`);
if (fallidas.length) partes.push(`${plural(fallidas.length, 'publicación no salió', 'publicaciones no salieron')}: te avisamos por mail`);
if (imagenesMal.length) partes.push(`${plural(imagenesMal.length, 'imagen de las próximas publicaciones no abre', 'imágenes de las próximas publicaciones no abren')}: te avisamos por mail`);

const cuerpoMail = [
  'Hola,',
  '',
  ...(fallidas.length
    ? [`Estas publicaciones no salieron en ${red}:`, ...fallidas.map((p) => `• ${cuando(p)} · «${p.resumen}»: ${p.error}.`), '', 'Publicalas a mano, o corregí lo que dice y cambiá algo del texto o de la imagen para que la volvamos a intentar.', '']
    : []),
  ...(imagenesMal.length
    ? [`Las imágenes de estas publicaciones no se pueden abrir y ${red} no las va a poder publicar:`, ...imagenesMal.map((p) => `• ${cuando(p)} · «${p.resumen}»: ${p.link}`), '', 'Fijate que el link sea de una foto y esté compartido como «Cualquier persona con el vínculo» (en Drive: Compartir → Acceso general).', '']
    : []),
  ...(ok.length ? [`Además publicamos ${ok.length === 1 ? 'una' : ok.length} sin problemas: quedó anotado en la planilla.`, ''] : []),
  'vernatizaciones',
].join('\n');

return [
  {
    json: {
      escribir: data.length ? { valueInputOption: 'USER_ENTERED', data } : null,
      avisar: fallidas.length + imagenesMal.length > 0,
      hayNovedades: partes.length > 0,
      asunto: fallidas.length ? `${plural(fallidas.length, 'publicación no salió', 'publicaciones no salieron')} en ${red}` : `Revisá las imágenes de tus próximas publicaciones en ${red}`,
      texto: cuerpoMail,
      resultado: fallidas.length ? 'error' : 'ok',
      detalle: `${partes.join('. ')}.`,
      claves: [...ok, ...fallidas, ...imagenesMal].map((p) => p.clave).join(','),
      // La web marca la cuenta como desconectada (conexiones de Meta: instagram o messenger).
      cuentaVencida: vencida ? (plan.red === 'instagram' ? 'instagram' : 'messenger') : '',
    },
  },
];
