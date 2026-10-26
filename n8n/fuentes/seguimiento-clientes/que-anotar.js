// @incluir planillas
// La tarea para la planilla de pendientes: responderle al contacto. Vence hoy
// si la IA dijo que es prioridad alta; si no, mañana.
const c = $('Datos del contacto').first().json;
const { analisis } = $('Preparar el aviso').first().json;
const datos = [c.email, c.telefono].filter(Boolean).join(', ');
const consulta = c.mensaje ? `: «${c.mensaje.replace(/\s+/g, ' ').slice(0, 120)}${c.mensaje.length > 120 ? '…' : ''}»` : '';
const etiqueta = analisis ? `[${analisis.categoria}${analisis.prioridad === 'alta' ? ', prioridad alta' : ''}] ` : '';
return [
  {
    json: {
      tareas: [
        {
          detalle: `${etiqueta}Responderle a ${c.nombre} (${datos})${consulta}`,
          vence: hoyISO(analisis?.prioridad === 'alta' ? 0 : 1),
        },
      ],
    },
  },
];
