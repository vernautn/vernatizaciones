// Genera n8n/templates/respuestas-ia-mensajes.json (la plantilla que usa la web).
// El código de los nodos Code vive en los .js de esta carpeta (los usa también
// Instagram): se edita ahí, se prueba con probar.mjs y se regenera con:
//   node n8n/fuentes/respuestas-ia-mensajes/generar.mjs
// El recorrido está en plantilla.mjs (el mismo para WhatsApp e Instagram).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarRespuestasIA } from "./plantilla.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
generarRespuestasIA({
  carpeta: aqui,
  destino: process.argv[2] ?? join(aqui, "..", "..", "templates", "respuestas-ia-mensajes.json"),
  nombre: "Respuestas automáticas con IA por WhatsApp",
  canal: "whatsapp",
  prefijos: {
    prefijoNodos: "2f6c8a15-7d3e-4b9a-c1e4",
    prefijoCondiciones: "e8b4d2a6-1c5f-4a7e-9b3d",
    prefijoAsignaciones: "4a7e1c93-6b2d-4f8a-a5c1",
  },
});
