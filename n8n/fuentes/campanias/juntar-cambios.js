// @incluir planillas
// @incluir celdas
// Todo lo que se anota en la planilla en esta vuelta, en un solo pedido
// (values:batchUpdate): los N° y estados que faltaban, las pruebas que
// salieron, el avance de la campaña que se está enviando y los borradores
// de la IA. También las claves para el Historial: los mails que salieron y
// los que no se mandaron porque esa persona se dio de baja (cuentan como
// hechos). Los que fallaron se reintentan en la vuelta siguiente.
const plan = $('Qué hacer').first().json;
const hoja = plan.hoja;
const col = plan.columnas;
const data = [...plan.cambios];
const anotar = (fila, campo, valor) => data.push(celda(hoja, fila, col[campo], valor));
const ahora = new Intl.DateTimeFormat('sv-SE', {
  timeZone: ZONA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
}).format(new Date());

// Lo que salió (el nodo de Gmail sigue aunque falle uno; se emparejan por orden).
const enviados = [];
const fallidos = [];
if ($('Mandar los mails').isExecuted) {
  $('Mandar los mails')
    .all()
    .forEach((item, i) => {
      const m = $('Mails de esta vuelta').all()[i].json;
      (item.json.error ? fallidos : enviados).push(m);
    });
}

// Las pruebas: a «Revisar», con a quién salió.
for (const p of enviados.filter((m) => m.tipo === 'prueba')) {
  const fila = plan.pruebas.find((x) => x.clave === p.clave)?.fila;
  if (!fila) continue;
  anotar(fila, 'estado', 'Revisar');
  anotar(fila, 'comentario', `Prueba enviada a ${p.para} (${ahora}). Si está bien, poné «Enviar».`);
}

// La campaña que se está enviando.
const elegidos = $('Elegir los de esta vuelta').isExecuted ? $('Elegir los de esta vuelta').first().json : null;
const suscripciones = $('Pedir las bajas').isExecuted ? $('Pedir las bajas').first().json : null;
const bajas = new Set((suscripciones?.bajas ?? []).map(String));
const deBaja = (elegidos?.lote ?? []).filter((d) => bajas.has(d.mail));
const salieron = enviados.filter((m) => m.tipo === 'campania');
let campania = null;
if (plan.envio && elegidos) {
  const e = plan.envio;
  const hechos = salieron.length + deBaja.length;
  const quedan = Math.max(0, elegidos.pendientes - hechos);
  const total = e.audiencia.length;
  const listos = total - quedan;
  const hoyTotal = e.enviadosHoy + salieron.length;
  campania = { quien: e.quien, salieron: salieron.length, deBaja: deBaja.length, quedan, total, fallaron: fallidos.filter((m) => m.tipo === 'campania').length };
  anotar(e.fila, 'enviados', listos);
  if (salieron.length) {
    anotar(e.fila, 'hoy', `${plan.hoy}: ${hoyTotal}`);
    anotar(e.fila, 'ultimoEnvio', ahora);
  }
  if (quedan === 0) {
    anotar(e.fila, 'estado', 'Enviada');
    anotar(
      e.fila,
      'comentario',
      `Terminada (${ahora}): ${plural(total, 'cliente', 'clientes')} en «Para»${e.recortada ? ' (solo los primeros 5000 de la lista)' : ''}; les escribimos a todos menos a los que se dieron de baja.`,
    );
  } else {
    anotar(e.fila, 'estado', 'Enviando');
    anotar(
      e.fila,
      'comentario',
      elegidos.topeDelDia
        ? `Faltan ${quedan}: llegaste al tope de ${elegidos.porDia} por día; sigue mañana.`
        : `Faltan ${quedan}: salen de a ${elegidos.porVuelta} cada 15 minutos.`,
    );
  }
}
// Los borradores de la IA.
const borradores = [];
const borradoresFallidos = [];
if ($('Armar con IA').isExecuted) {
  $('Armar con IA')
    .all()
    .forEach((item, i) => {
      const b = $('Pedir los borradores').all()[i].json;
      const salida = item.json ?? {};
      const candidato = salida.candidates?.[0];
      const bloqueada = Boolean(salida.promptFeedback?.blockReason) || !['STOP', 'MAX_TOKENS'].includes(candidato?.finishReason ?? 'STOP');
      let leido = null;
      if (!salida.error && !bloqueada) {
        try {
          leido = JSON.parse(
            (candidato?.content?.parts ?? [])
              .filter((p) => !p.thought && typeof p.text === 'string')
              .map((p) => p.text)
              .join(''),
          );
        } catch {
          leido = null;
        }
      }
      const asunto = String(leido?.asunto ?? '').replace(/\s+/g, ' ').trim().slice(0, 150);
      const mensaje = String(leido?.mensaje ?? '').trim().slice(0, 5000);
      anotar(b.fila, 'estado', 'Revisar');
      if (!asunto || !mensaje) {
        anotar(b.fila, 'comentario', 'La IA no pudo armarla: escribí el asunto y el mensaje, o volvé a poner «Armar».');
        borradoresFallidos.push(b.quien);
        return;
      }
      anotar(b.fila, 'asunto', seguro(asunto));
      anotar(b.fila, 'mensaje', seguro(mensaje));
      anotar(b.fila, 'comentario', 'Borrador de la IA: revisalo (y completá lo que diga [completar]); después poné «Probar» o «Enviar».');
      borradores.push(b.quien);
    });
}

const todo = data.length ? [...plan.nuevas, ...data] : [];
const claves = [...enviados.map((m) => m.clave), ...deBaja.map((d) => d.clave)];
return [
  {
    json: {
      hayQueAnotar: todo.length > 0,
      cuerpo: { valueInputOption: 'USER_ENTERED', data: todo },
      pruebas: enviados.filter((m) => m.tipo === 'prueba').map((m) => m.quien),
      campania,
      borradores,
      borradoresFallidos,
      fallidos: fallidos.length,
      claves: claves.join(','),
    },
  },
];
