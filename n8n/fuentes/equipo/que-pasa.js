// @incluir planillas
// @incluir grilla
// @incluir celdas
// @incluir tareas
// @incluir equipo
// Novedades del equipo, con tu planilla del equipo (una fila por persona):
// - Ingresos: quien empieza en los próximos 14 días (o empezó hace hasta 3).
// - Egresos: quien deja la empresa en los próximos 14 días (o hace hasta 3).
// - Ausencias (si elegiste la planilla): las que empiezan en los próximos 7
//   días o están en curso, con las tareas que esa persona tiene para esos días.
// Cada novedad se avisa una vez (tiene su clave). Lo viejo no se avisa.
const DIAS_ANTES = 14;
const DIAS_DESPUES = 3;
const DIAS_AUSENCIAS = 7;
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const leidas = $input.all().map((i) => i.json);
const leida = (papel) => {
  const i = pedidos.findIndex((p) => p.papel === papel);
  return i < 0 ? null : leidas[i];
};
const hoy = hoyISO();
const enVentana = (fecha) => fecha && diasEntre(hoy, fecha) <= DIAS_ANTES && diasEntre(hoy, fecha) >= -DIAS_DESPUES;

const personas = personasDelEquipo(leida('equipo'), config.equipoGid);
if (!leida('equipo')?.sheets?.length) throw new Error('vz: La planilla del equipo no tiene ninguna pestaña.');

const altas = personas
  .filter((p) => enVentana(p.ingreso) && !p.egreso)
  .map((p) => ({
    clave: clave('alta', huellaTexto(`${normalizar(p.nombre)}|${p.ingreso}`)),
    claveBienvenida: clave('bienvenida', huellaTexto(`${normalizar(p.nombre)}|${p.ingreso}`)),
    nombre: p.nombre,
    mail: p.mail,
    puesto: p.puesto,
    fecha: p.ingreso,
    dias: diasEntre(hoy, p.ingreso),
  }));
const bajas = personas
  .filter((p) => enVentana(p.egreso))
  .map((p) => ({
    clave: clave('baja', huellaTexto(`${normalizar(p.nombre)}|${p.egreso}`)),
    nombre: p.nombre,
    puesto: p.puesto,
    fecha: p.egreso,
    dias: diasEntre(hoy, p.egreso),
  }));

// --- Las tareas abiertas (para ver qué le queda a quien va a faltar) ---
const tareas = [];
if (leida('pendientes')) {
  const hojaP = hojaDeGrilla(leida('pendientes'), config.pendientesGid, [/pendiente/, /tarea/]);
  const filasP = hojaP ? filasDeGrilla(hojaP) : [];
  const cp = columnas(filasP[0] ?? [], ALIAS_PENDIENTES);
  if (cp.detalle !== undefined && cp.responsable !== undefined) {
    for (const f of filasP.slice(1)) {
      const detalle = texto(f[cp.detalle]).replace(/\s+/g, ' ');
      const responsable = texto(f[cp.responsable]);
      if (!detalle || !responsable || TAREA_TERMINADA.has(normalizar(f[cp.estado]))) continue;
      tareas.push({ detalle, responsable, vence: fechaISO(f[cp.vence]) });
    }
  }
}

// --- Las ausencias ---
const ausencias = [];
if (leida('ausencias')) {
  const hojaA = hojaDeGrilla(leida('ausencias'), config.ausenciasGid, [/ausencia/, /licencia/, /vacacion/]);
  const filasA = hojaA ? filasDeGrilla(hojaA) : [];
  const ca = columnas(filasA[0] ?? [], {
    nombre: ['nombre', 'nombre y apellido', 'persona', 'empleado', 'empleada', 'quien'],
    desde: ['desde', 'inicio', 'empieza', 'fecha', 'dia', 'primer dia'],
    hasta: ['hasta', 'fin', 'termina', 'ultimo dia'],
    motivo: ['motivo', 'tipo', 'detalle', 'causa'],
  });
  const faltan = [['nombre', '«Nombre»'], ['desde', '«Desde»']].filter(([k]) => ca[k] === undefined);
  if (faltan.length && filasA.length > 1) throw new Error(`vz: A tu planilla de ausencias le falta ${enumerar(faltan.map(([, t]) => t))}.`);
  for (const f of filasA.slice(1)) {
    const nombre = texto(f[ca.nombre]).replace(/\s+/g, ' ');
    const desde = fechaISO(f[ca.desde]);
    const hasta = (ca.hasta !== undefined && fechaISO(f[ca.hasta])) || desde;
    if (!nombre || !desde || hasta < desde) continue;
    // Las que están en curso o empiezan en la próxima semana.
    if (hasta < hoy || diasEntre(hoy, desde) > DIAS_AUSENCIAS) continue;
    const persona = personaDe(nombre, personas);
    const esDeElla = (t) => {
      const r = personaDe(t.responsable, personas);
      return (persona && r === persona) || normalizar(t.responsable) === normalizar(nombre);
    };
    // Las que vencen mientras no está (y, si ya se fue, también las que dejó vencidas).
    const pendientes = tareas.filter((t) => esDeElla(t) && t.vence && t.vence <= hasta && (t.vence >= desde || desde <= hoy));
    ausencias.push({
      clave: clave('ausencia', huellaTexto(`${normalizar(nombre)}|${desde}|${hasta}`)),
      nombre,
      desde,
      hasta,
      motivo: ca.motivo === undefined ? '' : texto(f[ca.motivo]),
      dias: diasEntre(desde, hasta) + 1,
      yaEmpezo: desde <= hoy,
      tareas: pendientes.slice(0, 15).map((t) => `${t.detalle.slice(0, 160)}${t.vence < hoy ? ` (venció el ${fechaTexto(t.vence)})` : ` (para el ${fechaTexto(t.vence)})`}`),
    });
  }
}

const conBienvenida = Boolean(texto(config.bienvenida));
return [
  {
    json: {
      hoy,
      personas: personas.length,
      altas,
      bajas,
      ausencias,
      ids: [
        ...altas.flatMap((a) => (conBienvenida && a.mail ? [a.clave, a.claveBienvenida] : [a.clave])),
        ...bajas.map((b) => b.clave),
        ...ausencias.map((a) => a.clave),
      ].join(','),
    },
  },
];
