// --- El equipo (n8n/fuentes/ayudas/equipo.js; va después de «planillas» y «grilla») ---
// La planilla del equipo: una fila por persona. La usan «Equipo: ingresos,
// egresos y ausencias» y «Tareas del equipo» (para saber el mail de cada una).
const ALIAS_EQUIPO = {
  nombre: ['nombre', 'nombre y apellido', 'persona', 'empleado', 'empleada'],
  mail: ['mail', 'email', 'e-mail', 'correo'],
  puesto: ['puesto', 'area', 'sector', 'rol', 'cargo', 'tarea'],
  ingreso: ['ingreso', 'fecha de ingreso', 'empieza', 'alta', 'inicio'],
  egreso: ['egreso', 'fecha de egreso', 'baja', 'ultimo dia', 'fin'],
  estado: ['estado'],
};

/** Las personas de la planilla del equipo (o [] si no hay planilla). */
function personasDelEquipo(planilla, gid) {
  const hoja = planilla ? hojaDeGrilla(planilla, gid, [/equipo/, /personal/, /emplead/]) : null;
  if (!hoja) return [];
  const filas = filasDeGrilla(hoja);
  const col = columnas(filas[0] ?? [], ALIAS_EQUIPO);
  if (col.nombre === undefined) {
    if (filas.length > 1) throw new Error('vz: A tu planilla del equipo le falta la columna «Nombre».');
    return [];
  }
  const dato = (f, k) => (col[k] === undefined ? '' : f[col[k]]);
  return filas
    .slice(1)
    .map((f, i) => {
      const mail = texto(dato(f, 'mail')).toLowerCase();
      return {
        fila: i + 2,
        nombre: texto(dato(f, 'nombre')).replace(/\s+/g, ' '),
        mail: mailValido(mail) ? mail : '',
        puesto: texto(dato(f, 'puesto')),
        ingreso: fechaISO(dato(f, 'ingreso')),
        egreso: fechaISO(dato(f, 'egreso')),
        estado: normalizar(dato(f, 'estado')),
      };
    })
    .filter((p) => p.nombre);
}

/**
 * A quién se refiere un texto («Ana», «ana lópez» o su mail): la persona del
 * equipo, o null si no hay ninguna o hay más de una con ese nombre.
 */
function personaDe(quien, personas) {
  const q = normalizar(quien);
  if (!q) return null;
  const porMail = personas.filter((p) => p.mail && p.mail === q);
  if (porMail.length) return porMail[0];
  const exactas = personas.filter((p) => normalizar(p.nombre) === q);
  if (exactas.length === 1) return exactas[0];
  const porNombre = personas.filter((p) => normalizar(p.nombre).split(' ')[0] === q);
  return porNombre.length === 1 ? porNombre[0] : null;
}

/** El mail de un responsable: el que escribieron, o el de esa persona en la planilla del equipo ('' si no se sabe). */
function mailDeResponsable(quien, personas) {
  const t = texto(quien).toLowerCase();
  if (mailValido(t)) return t;
  return personaDe(quien, personas)?.mail ?? '';
}
// --- Fin del equipo ---
