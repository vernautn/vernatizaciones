// @incluir planillas
// Los mails para vos: las ideas de la semana (si se anotaron en la planilla)
// y lo que toca publicar hoy (solo si no te lo mandamos ya). Si no hay
// ninguno, un item «nada» (el IF lo saltea).
const plan = $('Qué hacer').first().json;
const config = $('Datos de la configuración').first().json;
const filtro = $('Filtrar los ya hechos');
const nuevas = new Set(filtro.isExecuted ? (filtro.first().json.nuevas ?? []).map(String) : []);
const anotar = $('Anotar las ideas');
const ideas = $('Leer las ideas').isExecuted ? $('Leer las ideas').first().json.ideas : [];
const anotadas = ideas.length > 0 && anotar.isExecuted && !anotar.first().json.error;
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const diaLindo = (iso) => `${DIAS[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${fechaTexto(iso).slice(0, 5)}`;

const mails = [];
if (anotadas) {
  mails.push({
    tipo: 'ideas',
    clave: plan.claveBorradores,
    para: config.destinatarios,
    asunto: `${ideas.length === 1 ? 'Una idea' : `${ideas.length} ideas`} de publicaciones para esta semana`,
    texto: [
      'Hola:',
      '',
      `Te dejamos en tu planilla de publicaciones ${ideas.length === 1 ? 'una idea' : `${ideas.length} ideas`} para esta semana:`,
      '',
      ...ideas.map((i) => `• ${diaLindo(i.fecha)} · ${i.red}: ${i.texto.replace(/\s+/g, ' ').slice(0, 120)}${i.texto.length > 120 ? '…' : ''}`),
      '',
      'Revisalas y cambiá lo que quieras. En las que vayas a publicar, poné «Aprobada»: ese día te las recordamos listas para copiar.',
    ].join('\n'),
  });
}
if (plan.recordatorio && nuevas.has(plan.recordatorio.clave)) {
  mails.push({ tipo: 'hoy', clave: plan.recordatorio.clave, para: config.destinatarios, asunto: plan.recordatorio.asunto, texto: plan.recordatorio.texto });
}
return mails.length ? mails.map((json) => ({ json })) : [{ json: { nada: true } }];
