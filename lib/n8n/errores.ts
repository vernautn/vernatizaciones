/*
  Lo que ve la empresa en el Historial cuando falla un paso de una
  automatización. El workflow de errores manda el nombre del paso (el nodo de
  n8n) y el mensaje de error; los que empiezan con "vz: " los escribió la
  plantilla pensando en el usuario y se muestran tal cual.
*/

const POR_PASO: Record<string, string> = {
  "Leer planillas":
    "No pudimos abrir tus planillas. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas. Si sigue pasando, volvé a conectar tu cuenta de Google.",
  "Escribir el resumen con IA":
    "No pudimos escribir el resumen con IA. Vamos a volver a intentarlo en la próxima ejecución.",
  "Mandar el mail": "No pudimos mandar el mail. Revisá que tu cuenta de Google siga conectada.",
};

export function detalleDeError(paso: string, error: string) {
  // n8n agrega al final de los errores de un nodo Code algo como " [line 12]".
  const propio = error.match(/^vz: ([\s\S]*?)(?:\s*\[line \d+[^\]]*\])?$/);
  if (propio) return propio[1].trim();
  return POR_PASO[paso] ?? `No se pudo completar el paso «${paso}».`;
}
