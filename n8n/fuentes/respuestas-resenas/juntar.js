// @incluir planillas
// @incluir celdas
// Lo que devolvió la IA para cada reseña: la respuesta sugerida y el tema van
// a la planilla («Para responder» en «Estado», si está vacío), y las negativas
// (pocas estrellas o, según la IA, un cliente disconforme) arman un aviso
// para vos, con la clave de la reseña (una sola vez). Si la IA falla con
// una, queda sin respuesta y se vuelve a intentar en la vuelta siguiente.
const plan = $('Qué hacer').first().json;
const data = [];
const avisos = [];
const listas = [];
let fallaron = 0;
$('Pensar las respuestas con IA')
  .all()
  .forEach((item, i) => {
    const p = $('Pedidos a la IA').all()[i].json;
    const salida = item.json ?? {};
    const candidato = salida.candidates?.[0];
    const bloqueada = Boolean(salida.promptFeedback?.blockReason) || !['STOP', 'MAX_TOKENS'].includes(candidato?.finishReason ?? 'STOP');
    let leido = null;
    if (!salida.error && !bloqueada) {
      try {
        leido = JSON.parse(
          (candidato?.content?.parts ?? [])
            .filter((x) => !x.thought && typeof x.text === 'string')
            .map((x) => x.text)
            .join(''),
        );
      } catch {
        leido = null;
      }
    }
    const respuesta = String(leido?.respuesta ?? '').trim().slice(0, 2000);
    if (!respuesta) {
      fallaron++;
      return;
    }
    const tema = texto(leido.tema).slice(0, 80);
    const negativa = leido.negativa === true || (p.estrellas !== null && p.estrellas <= plan.umbral);
    const anotar = (campo, valor) => data.push(celda(plan.hoja, p.fila, plan.columnas[campo], valor));
    anotar('respuesta', seguro(respuesta));
    anotar('estado', negativa ? 'Negativa: responder' : 'Para responder');
    if (tema) anotar('comentario', seguro(tema));
    listas.push({ cliente: p.cliente, negativa });
    if (negativa) {
      avisos.push({
        clave: clave('resena', 'negativa', huellaTexto(`${p.cliente}|${p.resena}`)),
        cliente: p.cliente || 'un cliente',
        asunto: `Reseña negativa${p.donde ? ` en ${p.donde}` : ''}: ${p.cliente || 'un cliente'}${p.estrellas !== null ? ` (${p.estrellas} ★)` : ''}`,
        texto: [
          'Hola:',
          '',
          `${p.cliente || 'Un cliente'} dejó una reseña negativa${p.donde ? ` en ${p.donde}` : ''}${p.estrellas !== null ? ` (${p.estrellas} de 5 estrellas)` : ''}${tema ? ` sobre ${tema}` : ''}:`,
          '',
          `«${p.resena}»`,
          '',
          'Te dejamos una respuesta sugerida (también está en tu planilla). Revisala antes de publicarla:',
          '',
          respuesta,
          '',
          'Conviene responder pronto: muestra que te importa, a quien la escribió y a los que la leen.',
        ].join('\n'),
      });
    }
  });

const todo = data.length ? [...plan.nuevas, ...data] : [];
return [
  {
    json: {
      hayQueAnotar: todo.length > 0,
      cuerpo: { valueInputOption: 'USER_ENTERED', data: todo },
      listas,
      fallaron,
      avisos,
      ids: avisos.map((a) => a.clave).join(','),
    },
  },
];
