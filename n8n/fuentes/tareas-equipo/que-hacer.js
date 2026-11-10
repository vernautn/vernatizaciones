// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir estados
// @incluir tareas
// @incluir equipo
// Tareas del equipo, con la planilla de pendientes (la del Resumen diario, la
// misma en la que anotan tareas las otras automatizaciones):
// 1. Reparto: una tarea abierta sin «Responsable» se le asigna a quien digan
//    tus reglas («palabra: persona») o, si ninguna coincide, a la persona por
//    defecto. Queda escrito en la planilla (nunca se pisa lo que ya dice).
// 2. Aviso al responsable: por cada tarea nueva que le toca (una vez).
// 3. Una vez por día, desde la hora elegida: a cada persona, sus tareas
//    vencidas, de hoy y de mañana; y a vos, todas las vencidas.
// El mail de cada persona sale de «Responsable» (si es un mail) o de la
// planilla del equipo (si escribiste su nombre).
const DIAS_NUEVA = 2;
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const leidas = $input.all().map((i) => i.json);
const leida = (papel) => {
  const i = pedidos.findIndex((p) => p.papel === papel);
  return i < 0 ? null : leidas[i];
};
const aMano = $('Ejecutar ahora').isExecuted;
const { hoy, hora } = ahoraEnArgentina();
const maniana = sumarDias(hoy, 1);
const tocaElResumen = aMano || hora >= (Number(config.hora) || 0);
const destinatarios = String(config.destinatarios ?? '').split(',').map((m) => m.trim().toLowerCase()).filter(mailValido);
const vacio = { hayQueAnotar: false, cuerpo: { valueInputOption: 'USER_ENTERED', data: [] }, avisos: [], ids: '', asignadas: 0, abiertas: 0, aMano };

const hojaP = hojaDeGrilla(leida('pendientes'), config.pendientesGid, [/pendiente/, /tarea/]);
if (!hojaP) throw new Error('vz: La planilla de pendientes no tiene ninguna pestaña.');
const filas = filasDeGrilla(hojaP);
if (filas.length < 2) return [{ json: vacio }];
const hoja = rangoHoja(hojaP.properties?.title ?? 'Hoja 1');
const encabezados = filas[0];
const { col, nuevas } = ubicarColumnas(encabezados, ALIAS_PENDIENTES, {
  obligatorias: [['detalle', '«Detalle»']],
  agregables: [['responsable', 'Responsable']],
  planilla: 'pendientes',
});
const dato = (f, k) => (col[k] === undefined || col[k] >= encabezados.length ? '' : f[col[k]]);
const personas = personasDelEquipo(leida('equipo'), config.equipoGid);

// --- Las reglas de reparto: «palabra, otra palabra: persona», una por renglón ---
const reglas = String(config.reglas ?? '')
  .split(/\n+/)
  .map((renglon) => {
    const i = renglon.lastIndexOf(':');
    if (i < 1) return null;
    const palabras = renglon.slice(0, i).split(',').map(normalizar).filter(Boolean);
    const persona = texto(renglon.slice(i + 1));
    return palabras.length && persona ? { palabras, persona } : null;
  })
  .filter(Boolean);
const porDefecto = texto(config.responsablePorDefecto);
const aQuienLeToca = (detalle) => {
  const d = normalizar(detalle);
  return reglas.find((r) => r.palabras.some((p) => d.includes(p)))?.persona ?? porDefecto;
};

// --- Las tareas abiertas ---
const cambios = [];
let asignadas = 0;
const tareas = [];
filas.slice(1).forEach((f, i) => {
  const detalle = texto(dato(f, 'detalle')).replace(/\s+/g, ' ');
  if (!detalle || TAREA_TERMINADA.has(normalizar(dato(f, 'estado')))) return;
  const t = { fila: i + 2, detalle, fecha: fechaISO(dato(f, 'fecha')), vence: fechaISO(dato(f, 'vence')), responsable: texto(dato(f, 'responsable')), recien: false };
  if (!t.responsable) {
    const persona = aQuienLeToca(detalle);
    if (persona) {
      t.responsable = persona;
      t.recien = true;
      asignadas++;
      cambios.push(celda(hoja, t.fila, col.responsable, seguro(persona)));
    }
  }
  t.mail = mailDeResponsable(t.responsable, personas);
  t.vencida = Boolean(t.vence) && t.vence < hoy;
  tareas.push(t);
});

const corta = (t) => (t.detalle.length > 160 ? `${t.detalle.slice(0, 157)}…` : t.detalle);
const cuando = (t) => {
  if (!t.vence) return '';
  const d = diasEntre(hoy, t.vence);
  return d < 0 ? ` (venció el ${fechaTexto(t.vence)}, hace ${plural(-d, 'día', 'días')})` : d === 0 ? ' (para hoy)' : d === 1 ? ' (para mañana)' : ` (para el ${fechaTexto(t.vence)})`;
};
const linea = (t, conQuien = false) => `- ${corta(t)}${cuando(t)}${conQuien && t.responsable ? ` — ${t.responsable}` : ''}`;
const nombreDe = (mail) => (personas.find((p) => p.mail === mail)?.nombre ?? '').split(' ')[0];
const avisos = [];

// --- 2. Tareas nuevas para cada responsable ---
const porMail = new Map();
for (const t of tareas) if (t.mail) porMail.set(t.mail, [...(porMail.get(t.mail) ?? []), t]);
for (const [mail, lista] of porMail) {
  const nuevasDe = lista.filter((t) => t.recien || (t.fecha && diasEntre(t.fecha, hoy) <= DIAS_NUEVA && diasEntre(t.fecha, hoy) >= 0));
  if (nuevasDe.length) {
    avisos.push({
      tipo: 'nuevas',
      mail,
      nombre: nombreDe(mail),
      tareas: nuevasDe.map((t) => ({ clave: clave('tarea', huellaTexto(`${normalizar(t.detalle)}|${t.fecha}|${mail}`)), linea: linea(t) })),
    });
  }
}

// --- 3. El resumen del día ---
if (tocaElResumen) {
  for (const [mail, lista] of porMail) {
    const vencidas = lista.filter((t) => t.vencida);
    const deHoy = lista.filter((t) => t.vence === hoy);
    const deManiana = lista.filter((t) => t.vence === maniana);
    if (!vencidas.length && !deHoy.length) continue;
    const partes = [];
    if (vencidas.length) partes.push(`Vencidas:\n${vencidas.map((t) => linea(t)).join('\n')}`);
    if (deHoy.length) partes.push(`Para hoy:\n${deHoy.map((t) => linea({ ...t, vence: '' })).join('\n')}`);
    if (deManiana.length) partes.push(`Para mañana:\n${deManiana.map((t) => linea({ ...t, vence: '' })).join('\n')}`);
    const otras = lista.length - vencidas.length - deHoy.length - deManiana.length;
    if (otras > 0) partes.push(`Y ${plural(otras, 'tarea más', 'tareas más')} para más adelante o sin fecha.`);
    avisos.push({
      tipo: 'resumen',
      mail,
      nombre: nombreDe(mail),
      clave: clave('resumen', hoy, huellaTexto(mail)),
      asunto: `Tus tareas de hoy: ${[vencidas.length && plural(vencidas.length, 'vencida', 'vencidas'), deHoy.length && `${deHoy.length} para hoy`].filter(Boolean).join(' y ')}`,
      cuerpo: partes.join('\n\n'),
    });
  }
  const vencidas = tareas.filter((t) => t.vencida).sort((a, b) => a.vence.localeCompare(b.vence));
  if (vencidas.length && destinatarios.length) {
    const sinResponsable = vencidas.filter((t) => !t.responsable).length;
    const sinMail = [...new Set(vencidas.filter((t) => t.responsable && !t.mail).map((t) => t.responsable))];
    const notas = [];
    if (sinResponsable) notas.push(`${plural(sinResponsable, 'no tiene', 'no tienen')} responsable.`);
    if (sinMail.length) notas.push(`No sabemos el mail de ${enumerar(sinMail)}: escribí su mail en «Responsable» o sumalo a la planilla del equipo y le avisamos.`);
    avisos.push({
      tipo: 'vencidas',
      mail: destinatarios.join(','),
      nombre: '',
      clave: clave('vencidas', hoy),
      asunto: `Tareas vencidas: ${vencidas.length}`,
      cuerpo: `${vencidas.length === 1 ? 'Hay 1 tarea vencida' : `Hay ${vencidas.length} tareas vencidas`} en tu planilla de pendientes:\n${vencidas.slice(0, 60).map((t) => linea(t, true)).join('\n')}${vencidas.length > 60 ? `\n… y ${vencidas.length - 60} más.` : ''}${notas.length ? `\n\n${notas.join(' ')}` : ''}`,
    });
  }
}

return [
  {
    json: {
      hayQueAnotar: cambios.length > 0,
      cuerpo: { valueInputOption: 'USER_ENTERED', data: cambios.length ? [...nuevas.map((n) => celda(hoja, 1, n.columna, n.titulo)), ...cambios] : [] },
      avisos,
      ids: avisos.flatMap((a) => (a.tipo === 'nuevas' ? a.tareas.map((t) => t.clave) : [a.clave])).slice(0, 500).join(','),
      asignadas,
      abiertas: tareas.length,
      aMano,
    },
  },
];
