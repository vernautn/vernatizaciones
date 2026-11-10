// @incluir planillas
// @incluir grilla
// @incluir celdas
// Qué hacer en esta vuelta con la planilla de campañas. Cada fila es una
// campaña; nada sale solo:
// - «Armar»: la IA escribe el asunto y el mensaje (con «Campaña» como idea y
//   lo que ya diga «Mensaje») y la campaña queda en «Revisar».
// - «Probar»: una muestra solo a tu mail de prueba; queda en «Revisar».
// - «Enviar»: sale a los clientes de «Para» (segmentos o tipo de la lista de
//   clientes), de a tandas cada 15 minutos, con un tope por día; pasa a
//   «Enviando» y, cuando le llegó a todos, a «Enviada». Una campaña a la vez.
// - «Pausada»: no sale más hasta que vuelvas a poner «Enviar».
// Cada destinatario tiene su clave (campaña y mail): nunca le llega dos veces.
const MAX_AUDIENCIA = 5000;
const POR_CONSULTA = 450;
const MAX_BORRADORES = 2;
const ESTADOS = {
  borrador: ['borrador'],
  armar: ['armar', 'armar con ia'],
  revisar: ['revisar'],
  probar: ['probar', 'prueba'],
  enviar: ['enviar'],
  enviando: ['enviando'],
  enviada: ['enviada', 'enviado'],
  pausada: ['pausada', 'pausar', 'en pausa'],
};
const ALIAS = {
  numero: ['n°', 'nº', 'n', 'no', 'numero', 'nro'],
  campania: ['campana', 'nombre', 'idea'],
  para: ['para', 'segmento', 'segmentos', 'a quienes', 'destinatarios'],
  asunto: ['asunto'],
  mensaje: ['mensaje', 'texto', 'cuerpo'],
  estado: ['estado'],
  enviados: ['enviados', 'enviada a'],
  hoy: ['enviados hoy'],
  ultimoEnvio: ['ultimo envio'],
  comentario: ['comentario', 'comentarios', 'notas'],
};
const SEGMENTOS = ['nuevo', 'frecuente', 'vip', 'en riesgo', 'inactivo', 'ocasional', 'prospecto'];
const config = $('Datos de la configuración').first().json;
const pedidos = $('Planillas a leer').all().map((i) => i.json);
const leidas = $('Leer las planillas').all().map((i) => i.json);
const leida = (papel) => leidas[pedidos.findIndex((p) => p.papel === papel)];
const { hoy } = (() => {
  const ahora = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
  return { hoy: ahora };
})();

// --- La planilla de campañas ---
const hojaCampanias = hojaDeGrilla(leida('campanias'), config.gid, [/campa/]);
if (!hojaCampanias) throw new Error('vz: La planilla de campañas no tiene ninguna pestaña.');
const hoja = rangoHoja(hojaCampanias.properties?.title ?? 'Hoja 1');
const filas = filasDeGrilla(hojaCampanias);
const { col, nuevas } = ubicarColumnas(filas[0] ?? [], ALIAS, {
  agregables: [
    ['numero', 'N°'], ['campania', 'Campaña'], ['para', 'Para'], ['asunto', 'Asunto'], ['mensaje', 'Mensaje'], ['estado', 'Estado'],
    ['enviados', 'Enviados'], ['hoy', 'Enviados hoy'], ['ultimoEnvio', 'Último envío'], ['comentario', 'Comentario'],
  ],
  planilla: 'campañas',
});
const cambios = [];
const anotar = (fila, campo, valor) => cambios.push(celda(hoja, fila, col[campo], valor));
const valor = (f, campo) => texto(f[col[campo]] ?? '');
let ultimoN = Math.max(0, ...filas.slice(1).map((f) => (/^\d+$/.test(valor(f, 'numero')) ? Number(valor(f, 'numero')) : 0)));

const campanias = [];
const desconocidos = new Set();
filas.slice(1).forEach((f, i) => {
  const c = {
    fila: i + 2,
    numero: valor(f, 'numero'),
    nombre: valor(f, 'campania'),
    para: valor(f, 'para'),
    asunto: valor(f, 'asunto'),
    mensaje: String(f[col.mensaje] ?? '').trim(),
    estadoTexto: valor(f, 'estado'),
    comentario: valor(f, 'comentario'),
    hoyTexto: valor(f, 'hoy'),
  };
  if (!c.nombre && !c.asunto && !c.mensaje && !c.estadoTexto) return;
  if (!c.numero) {
    c.numero = String(++ultimoN);
    anotar(c.fila, 'numero', c.numero);
  }
  c.estado = estadoDe(c.estadoTexto, ESTADOS);
  if (c.estado === '') {
    c.estado = 'borrador';
    anotar(c.fila, 'estado', 'Borrador');
  }
  if (c.estado === null) desconocidos.add(c.estadoTexto);
  c.quien = `N° ${c.numero}${c.nombre ? ` («${c.nombre}»)` : ''}`;
  campanias.push(c);
});
function estadoDe(v, nombres) {
  const t = normalizar(v);
  if (!t) return '';
  for (const [k, lista] of Object.entries(nombres)) if (lista.includes(t)) return k;
  return null;
}

// --- La lista de clientes ---
const hojaClientes = hojaDeGrilla(leida('clientes'), config.clientesGid, [/cliente/, /lista/]);
const filasClientes = hojaClientes ? filasDeGrilla(hojaClientes) : [];
const cc = columnas(filasClientes[0] ?? [], {
  nombre: ['nombre', 'nombre y apellido', 'cliente'],
  mail: ['mail', 'email', 'e-mail', 'correo'],
  segmento: ['segmento', 'segmento del cliente'],
  tipo: ['tipo', 'tipo de cliente', 'etapa'],
});
const clientes = [];
const vistos = new Set();
for (const f of filasClientes.slice(1)) {
  const mail = texto(f[cc.mail] ?? '').toLowerCase();
  if (!mailValido(mail) || vistos.has(mail)) continue;
  vistos.add(mail);
  clientes.push({
    mail,
    nombre: texto(f[cc.nombre] ?? ''),
    segmento: normalizar(f[cc.segmento] ?? ''),
    tipo: normalizar(f[cc.tipo] ?? ''),
  });
}
clientes.sort((a, b) => a.mail.localeCompare(b.mail));

/** Los clientes de «Para»: segmentos, «Clientes», «Prospectos» o «Todos» (separados por comas). */
function audienciaDe(para) {
  const pedidos = para.split(/[,;\n]| y /).map(normalizar).filter(Boolean);
  if (!pedidos.length) return { error: 'Falta «Para»: poné uno o más segmentos (por ejemplo «VIP, Frecuente»), «Clientes», «Prospectos» o «Todos».' };
  const raros = pedidos.filter((p) => !['todos', 'clientes', 'cliente', 'prospectos', ...SEGMENTOS].includes(p));
  if (raros.length) return { error: `No conocemos ${raros.map((r) => `«${r}»`).join(', ')} en «Para». Usá segmentos (${SEGMENTOS.join(', ')}), «Clientes», «Prospectos» o «Todos».` };
  if (pedidos.some((p) => SEGMENTOS.includes(p)) && cc.segmento === undefined) {
    return { error: 'Tu lista de clientes no tiene la columna «Segmento» (la completa «Lista de clientes al día»).' };
  }
  const lista = clientes.filter(
    (c) =>
      pedidos.includes('todos') ||
      (pedidos.some((p) => p.startsWith('cliente')) && (c.tipo === 'cliente' || (c.segmento && c.segmento !== 'prospecto'))) ||
      (pedidos.includes('prospectos') && (c.tipo === 'prospecto' || c.segmento === 'prospecto')) ||
      pedidos.includes(c.segmento),
  );
  return { lista };
}
const huellaDe = (c) => huellaTexto(`${c.asunto}|${c.mensaje}`);
const claveDe = (c, mail) => clave('camp', c.numero, huellaTexto(c.asunto), huellaTexto(mail));
const aRevisar = (c, comentario) => {
  anotar(c.fila, 'estado', 'Revisar');
  if (comentario !== c.comentario) anotar(c.fila, 'comentario', comentario);
};
const faltaTexto = (c) => !c.asunto || !c.mensaje;

const pruebas = [];
const borradores = [];
let envio = null;
const enCola = [];
for (const c of campanias) {
  if (c.estado === 'armar') {
    if (borradores.length >= MAX_BORRADORES) continue;
    if (!c.nombre && !c.mensaje) {
      aRevisar(c, 'Para armarla con IA, escribí en «Campaña» de qué se trata (por ejemplo, «20% de descuento en la semana del niño»).');
      continue;
    }
    borradores.push({ fila: c.fila, numero: c.numero, quien: c.quien, idea: c.nombre, mensaje: c.mensaje, para: c.para });
  } else if (c.estado === 'probar') {
    if (faltaTexto(c)) {
      aRevisar(c, 'Para probarla, completá «Asunto» y «Mensaje».');
      continue;
    }
    const { lista, error } = audienciaDe(c.para);
    if (error) {
      aRevisar(c, error);
      continue;
    }
    const ejemplo = lista[0];
    pruebas.push({
      fila: c.fila,
      quien: c.quien,
      clave: clave('campprueba', c.numero, huellaDe(c)),
      para: config.emailPrueba,
      asunto: `[Prueba] ${completar(c.asunto, ejemplo?.nombre || 'Ana')}`,
      texto: `${completar(c.mensaje, ejemplo?.nombre || 'Ana')}\n\n—\n${'Si no querés recibir más mails como este, podés darte de baja acá:'}\n(acá va el link de baja de cada cliente)`,
    });
  } else if (c.estado === 'enviar' || c.estado === 'enviando') {
    if (faltaTexto(c)) {
      aRevisar(c, 'Para enviarla, completá «Asunto» y «Mensaje».');
      continue;
    }
    const { lista, error } = audienciaDe(c.para);
    if (error) {
      aRevisar(c, error);
      continue;
    }
    if (!lista.length) {
      aRevisar(c, `No hay clientes con mail en «${c.para}».`);
      continue;
    }
    // Las campañas salen de a una: las demás esperan.
    if (envio) {
      if (c.estado === 'enviar' && !/^en cola/i.test(c.comentario)) anotar(c.fila, 'comentario', `En cola: sale cuando termine ${envio.quien}.`);
      enCola.push(c.quien);
      continue;
    }
    const [diaHoy, cuantosHoy] = c.hoyTexto.split(':').map((x) => x.trim());
    envio = {
      fila: c.fila,
      numero: c.numero,
      quien: c.quien,
      asunto: c.asunto,
      mensaje: c.mensaje,
      enviadosHoy: diaHoy === hoy ? Number(cuantosHoy) || 0 : 0,
      recortada: lista.length > MAX_AUDIENCIA,
      audiencia: lista.slice(0, MAX_AUDIENCIA).map((d) => ({ mail: d.mail, nombre: d.nombre, clave: claveDe(c, d.mail) })),
    };
  }
}

/** El mensaje para una persona: {nombre} (el primero) y {empresa}. «Hola {nombre}:» sin nombre queda «Hola:». */
function completar(t, nombre) {
  const primero = texto(nombre).split(/\s+/)[0];
  return String(t ?? '')
    .replace(/\{nombre\}/g, primero)
    .replace(/\{empresa\}/g, config.empresa ?? '')
    .replace(/Hola\s+([:,])/g, 'Hola$1');
}

// Las claves que hay que preguntarle a la web (de a 450 por consulta).
const claves = [...pruebas.map((p) => p.clave), ...(envio ? envio.audiencia.map((d) => d.clave) : [])];
const lotes = [];
for (let i = 0; i < claves.length; i += POR_CONSULTA) lotes.push(claves.slice(i, i + POR_CONSULTA).join(','));

return [
  {
    json: {
      hoy,
      hoja,
      columnas: col,
      nuevas: nuevas.map((n) => celda(hoja, 1, n.columna, n.titulo)),
      cambios,
      pruebas,
      borradores,
      envio,
      enCola,
      desconocidos: [...desconocidos],
      sinClientes: !hojaClientes,
      lotes,
    },
  },
];
