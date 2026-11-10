// @incluir planillas
// @incluir celdas
// Qué vence en tu planilla de documentos: contratos, habilitaciones, seguros,
// licencias, matafuegos… y también capacitaciones, cursos y reuniones (eso no
// «vence»: «es el» día que dice). Cada fila avisa:
// - con la anticipación de su columna «Avisar con (días)» (o la que elegiste),
// - una semana antes, el día anterior y el mismo día,
// - y, si es un documento que quedó vencido, una vez por semana durante dos
//   meses (hasta que cambies la fecha o pongas «Renovado»).
// El aviso va a los destinatarios de la empresa y, si la fila tiene «Mail», a
// esa persona (solo lo suyo). Cada aviso sale una vez por persona.
const MAX_FILAS = 300;
const config = $('Datos de la configuración').first().json;
const filas = $input.first().json.values ?? [];
const col = columnas(filas[0] ?? [], {
  documento: ['documento', 'nombre', 'detalle', 'descripcion', 'concepto', 'capacitacion', 'tema', 'que'],
  tipo: ['tipo', 'categoria', 'clase'],
  persona: ['persona', 'responsable', 'empleado', 'quien', 'a cargo', 'a cargo de'],
  mail: ['mail', 'email', 'e-mail', 'correo', 'mail del responsable', 'mail de la persona'],
  vence: ['vence', 'vencimiento', 'fecha', 'fecha de vencimiento', 'cuando', 'vence el'],
  avisar: ['avisar con (dias)', 'avisar con', 'dias de aviso', 'avisar', 'aviso (dias)', 'avisar dias antes', 'dias antes'],
  estado: ['estado'],
});
const faltan = [['documento', '«Documento»'], ['vence', '«Vence»']].filter(([k]) => col[k] === undefined);
if (faltan.length && filas.length > 0) {
  throw new Error(`vz: A tu planilla de documentos le falta ${enumerar(faltan.map(([, t]) => t))}. Fijate en la planilla modelo qué columnas lleva.`);
}

const hoy = hoyISO();
const diasPorDefecto = Math.min(365, Math.max(1, Math.round(Number(config.diasAntes) || 30)));
const destinatarios = String(config.destinatarios ?? '').split(',').map((m) => m.trim().toLowerCase()).filter(mailValido);
// Lo que ya está resuelto no avisa más.
const RESUELTO = /^(renovad|hech|list|complet|termin|realizad|cancelad|baja$|dado de baja|no aplica|no corresponde|ok$)/;
// Lo que tiene un día (no un vencimiento): después de la fecha no se reclama.
const EVENTO = /^(capacitaci|curso|taller|charla|reunion|examen|evento|entrenamiento|jornada|induccion)/;
const dato = (f, k) => (col[k] === undefined ? '' : f[col[k]]);

const items = [];
let revisados = 0;
for (const f of filas.slice(1, MAX_FILAS + 1)) {
  const documento = texto(dato(f, 'documento')).replace(/\s+/g, ' ');
  const vence = fechaISO(dato(f, 'vence'));
  if (!documento || !vence) continue;
  revisados++;
  if (RESUELTO.test(normalizar(dato(f, 'estado')))) continue;
  const tipo = texto(dato(f, 'tipo'));
  const esEvento = EVENTO.test(normalizar(tipo)) || EVENTO.test(normalizar(documento));
  const dias = diasEntre(hoy, vence);
  const antes = Math.min(365, Math.max(1, Math.round(numero(dato(f, 'avisar')) || diasPorDefecto)));
  let etapa = '';
  if (dias < 0) {
    // Vencido: una vez por semana, hasta 8 semanas. Lo que tenía un día ya pasó: nada.
    if (!esEvento && dias >= -60) etapa = `vencido${Math.floor((-dias - 1) / 7)}`;
  } else if (dias === 0) etapa = 'hoy';
  else if (dias === 1) etapa = 'maniana';
  else if (dias <= 7) etapa = 'semana';
  else if (dias <= antes) etapa = 'antes';
  if (!etapa) continue;
  const persona = texto(dato(f, 'persona'));
  const mail = texto(dato(f, 'mail')).toLowerCase();
  items.push({
    huella: huellaTexto(`${normalizar(documento)}|${normalizar(persona)}|${vence}`),
    documento,
    tipo,
    persona,
    mail: mailValido(mail) ? mail : '',
    vence,
    dias,
    etapa,
    esEvento,
  });
}

// Un aviso por persona: los destinatarios ven todo; cada persona con mail, lo suyo.
const cuando = (i) => {
  const d = i.dias;
  const fecha = fechaTexto(i.vence);
  if (i.esEvento) return d === 0 ? `es hoy (${fecha})` : d === 1 ? `es mañana (${fecha})` : `es el ${fecha} (en ${d} días)`;
  if (d < 0) return `venció el ${fecha} (hace ${plural(-d, 'día', 'días')})`;
  return d === 0 ? `vence hoy (${fecha})` : d === 1 ? `vence mañana (${fecha})` : `vence el ${fecha} (en ${d} días)`;
};
const linea = (i, conPersona) => `- ${i.documento}${i.tipo ? ` (${i.tipo})` : ''}${conPersona && i.persona ? ` — ${i.persona}` : ''}: ${cuando(i)}`;
const orden = (a, b) => a.dias - b.dias || a.documento.localeCompare(b.documento);
const personas = new Map();
const sumar = (mail, item, esLaEmpresa) => {
  const p = personas.get(mail) ?? { mail, esLaEmpresa, items: [] };
  p.esLaEmpresa = p.esLaEmpresa || esLaEmpresa;
  if (!p.items.includes(item)) p.items.push(item);
  personas.set(mail, p);
};
for (const i of items) {
  for (const d of destinatarios) sumar(d, i, true);
  if (i.mail) sumar(i.mail, i, false);
}
const avisos = [...personas.values()].map((p) => ({
  mail: p.mail,
  esLaEmpresa: p.esLaEmpresa,
  items: p.items.sort(orden).map((i) => ({
    clave: clave('doc', i.huella, i.etapa, huellaTexto(p.mail)),
    linea: linea(i, p.esLaEmpresa),
    nombre: i.persona,
    vencido: i.dias < 0,
    hoy: i.dias === 0,
  })),
}));

return [
  {
    json: {
      revisados,
      cantidad: items.length,
      avisos,
      ids: avisos.flatMap((a) => a.items.map((i) => i.clave)).slice(0, 500).join(','),
    },
  },
];
