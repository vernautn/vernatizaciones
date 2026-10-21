/** Lo que ya funciona de verdad. Se van prendiendo en cada etapa. */
export const capacidades = {
  /** n8n ejecuta las automatizaciones (etapa 3). */
  motor: false,
  /** La conexión con Google es real (OAuth) y no simulada (etapa 3). */
  googleReal: true,
  /** El link del formulario web recibe datos (etapa 4). */
  formularioWeb: false,
} as const;
