// @incluir planillas
// Los clientes que dejaron de comprar: su última compra (según la planilla de
// ventas) fue hace «días» o más. Para no repetir cada semana, el aviso y los
// mails son solo para los que pasaron el límite en los últimos 7 días. A cada
// uno se le escribe una vez por cada vez que deja de comprar (la clave lleva la
// fecha de su última compra).
const config = $('Datos de la configuración').first().json;
const filas = $input.first().json.values ?? [];
const col = columnas(filas[0], {
  fecha: ['fecha', 'dia', 'fecha de venta', 'fecha de pago'],
  cliente: ['cliente', 'nombre', 'comprador', 'pagador'],
  mail: ['mail', 'email', 'e-mail', 'mail del cliente', 'correo'],
  monto: ['monto', 'importe', 'total', 'precio'],
});
for (const [c, nombre] of [['fecha', '«Fecha»'], ['cliente', '«Cliente»']]) {
  if (col[c] === undefined) {
    throw new Error(`vz: En tu planilla de ventas falta la columna ${nombre}. Fijate en la planilla modelo qué columnas lleva.`);
  }
}

const dias = Math.max(15, Number(config.dias) || 60);
const hoy = hoyISO();
const ANONIMO = /^(|consumidor final|cliente de mercado pago|cliente|varios|mostrador)$/;

// Un cliente por mail (o por nombre, si no tiene): última compra, cantidad y total.
const clientes = new Map();
for (const fila of filas.slice(1)) {
  const celda = (c) => (col[c] === undefined ? '' : fila[col[c]]);
  const fecha = fechaISO(celda('fecha'));
  const nombre = texto(celda('cliente'));
  const mail = texto(celda('mail')).toLowerCase();
  if (!fecha || fecha > hoy || (ANONIMO.test(normalizar(nombre)) && !mailValido(mail))) continue;
  const id = mailValido(mail) ? mail : normalizar(nombre);
  const c = clientes.get(id) ?? { nombre, mail: mailValido(mail) ? mail : '', ultima: fecha, compras: 0, total: 0 };
  if (fecha >= c.ultima) {
    c.ultima = fecha;
    if (nombre && !ANONIMO.test(normalizar(nombre))) c.nombre = nombre;
  }
  c.compras++;
  c.total += numero(celda('monto')) ?? 0;
  clientes.set(id, c);
}

const inactivos = [...clientes.values()]
  .map((c) => ({ ...c, dias: diasEntre(c.ultima, hoy) }))
  .filter((c) => c.dias >= dias && c.dias <= 365);
const nuevos = inactivos.filter((c) => c.dias < dias + 7).sort((a, b) => b.total - a.total);

function linea(c) {
  const compras = plural(c.compras, 'compra', 'compras');
  const total = c.total ? `Te compró ${pesos(Math.round(c.total))} en ${compras}.` : `${compras[0].toUpperCase()}${compras.slice(1)}.`;
  return `• ${c.nombre || c.mail} — última compra el ${fechaTexto(c.ultima)} (hace ${c.dias} días). ${total}${c.mail ? ` ${c.mail}` : ''}`;
}
const mensaje = texto(config.texto);
const aviso = {
  asunto:
    nuevos.length === 1
      ? `${nuevos[0].nombre || 'Un cliente'} dejó de comprar`
      : `${nuevos.length} clientes dejaron de comprar`,
  texto: [
    `${nuevos.length === 1 ? 'Este cliente pasó' : 'Estos clientes pasaron'} esta semana los ${dias} días sin comprarte:`,
    '',
    ...nuevos.slice(0, 30).map(linea),
    ...(nuevos.length > 30 ? [`… y ${nuevos.length - 30} más.`] : []),
    '',
    `En total, ${plural(inactivos.length, 'cliente no te compra', 'clientes no te compran')} hace más de ${dias} días.`,
    mensaje ? 'A los que tienen mail les mandamos tu mensaje.' : 'Escribiles para saber cómo están: una oferta o un «¿te ayudamos con algo?» suele alcanzar.',
  ].join('\n'),
};

const completar = (t, nombre) =>
  String(t ?? '')
    .replace(/\{cliente\}/g, nombre)
    .replace(/\{empresa\}/g, config.empresa ?? '');
const candidatos = mensaje
  ? nuevos
      .filter((c) => c.mail)
      .map((c) => {
        const nombre = (c.nombre || '').split(/\s+/)[0] || 'cliente';
        return {
          clave: clave('inactivo', c.mail, c.ultima),
          para: c.mail,
          nombre: c.nombre || c.mail,
          asunto: completar(config.asunto, nombre),
          texto: completar(mensaje, nombre),
        };
      })
  : [];

return [
  {
    json: {
      dias,
      clientes: clientes.size,
      inactivos: inactivos.length,
      nuevos: nuevos.map((c) => c.nombre || c.mail),
      aviso,
      candidatos,
      ids: candidatos.map((c) => c.clave).join(','),
    },
  },
];
