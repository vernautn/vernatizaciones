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

  // Facturas recibidas a planilla (los errores de cada factura los arma la plantilla).
  "Buscar facturas en Gmail":
    "No pudimos revisar tus mails. Volvé a conectar tu cuenta de Google en Conexiones.",
  "Leer la planilla de gastos":
    "No pudimos abrir tu planilla de gastos. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.",
  "Leer los encabezados":
    "No pudimos leer tu planilla de gastos. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.",
  "Buscar las carpetas en Drive":
    "No pudimos abrir la carpeta de facturas en tu Google Drive. Volvé a conectar tu cuenta de Google en Conexiones.",
  "Crear la carpeta Facturas":
    "No pudimos crear la carpeta de facturas en tu Google Drive. Volvé a conectar tu cuenta de Google en Conexiones.",
  "Crear la carpeta del mes":
    "No pudimos crear la carpeta del mes en tu Google Drive. Volvé a conectar tu cuenta de Google en Conexiones.",
  "Leer el mail":
    "No pudimos abrir un mail con factura. Si sigue pasando, volvé a conectar tu cuenta de Google.",
  "Bajar el PDF":
    "No pudimos bajar el PDF de un mail con factura. Si sigue pasando, volvé a conectar tu cuenta de Google.",
};

export function detalleDeError(paso: string, error: string) {
  // n8n agrega al final de los errores de un nodo Code algo como " [line 12]".
  const propio = error.match(/^vz: ([\s\S]*?)(?:\s*\[line \d+[^\]]*\])?$/);
  if (propio) return propio[1].trim();
  return POR_PASO[paso] ?? `No se pudo completar el paso «${paso}».`;
}
