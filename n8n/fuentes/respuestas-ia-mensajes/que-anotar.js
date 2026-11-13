// @incluir planillas
// La tarea para la planilla de pendientes, solo cuando hace falta una persona
// (un pedido, una reserva, un reclamo, algo que la IA no sabía) o cuando no se
// le pudo responder al cliente. Vence hoy: el cliente está esperando.
const r = $('Leer la respuesta').first().json;
const enviada = $('Guardar la respuesta').isExecuted;
// En Instagram y en Messenger no hay número: solo un id que no le sirve a la empresa.
const sinNumero = r.canal === 'instagram' || r.canal === 'messenger';
const canal = { instagram: 'Instagram', messenger: 'Facebook' }[r.canal] || 'WhatsApp';
const cliente = sinNumero ? r.nombre || 'un cliente' : r.nombre ? `${r.nombre} (+${r.contacto})` : `+${r.contacto}`;
const motivo = r.motivo || (enviada ? '' : 'no le pudimos responder');

const tareas =
  r.derivar || !enviada
    ? [
        {
          detalle: `Responderle a ${cliente} por ${canal}${r.insatisfecho ? ' (está disconforme)' : r.categoria ? ` (${r.categoria})` : ''}${motivo ? `: ${motivo}` : ''}`,
          vence: hoyISO(),
        },
      ]
    : [];
return [{ json: { tareas } }];
