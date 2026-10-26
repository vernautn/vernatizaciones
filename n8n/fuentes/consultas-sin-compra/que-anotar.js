// @incluir planillas
// Una tarea por persona para la planilla de pendientes: contactarla hoy.
const { nuevos } = $('Los nuevos').first().json;
return [
  {
    json: {
      tareas: nuevos.map((c) => ({
        detalle: `Contactar a ${c.nombre || c.mail} (${[c.mail, c.telefono].filter(Boolean).join(', ')}): consultó el ${fechaTexto(c.fecha)} y todavía no compró`,
        vence: hoyISO(),
      })),
    },
  },
];
