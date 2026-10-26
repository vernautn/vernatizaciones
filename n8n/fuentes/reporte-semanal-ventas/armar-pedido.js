// El pedido a Gemini: un comentario corto sobre la semana, solo con estos números.
const { datos } = $('Calcular la semana').first().json;
const config = $('Datos de la configuración').first().json;

const instrucciones = `Sos quien le escribe al dueño de «${config.empresa}» un comentario sobre cómo le fue en la semana, a partir de los números que te pasan.
- De 2 a 4 oraciones, en español de Argentina (vos), cálido y concreto. Sin saludo, sin firma, sin títulos ni listas.
- Usá solo estos números: no inventes datos, causas ni porcentajes.
- Si sirve, una sugerencia práctica y simple (por ejemplo, reforzar lo que más se vendió o el mejor día).
- Si no hubo ventas, decilo con tacto y sugerí revisar que la planilla esté al día.`;

return [
  {
    json: {
      pedido: {
        system_instruction: { parts: [{ text: instrucciones }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(datos) }] }],
        generationConfig: { temperature: 0.5, maxOutputTokens: 400 },
      },
    },
  },
];
