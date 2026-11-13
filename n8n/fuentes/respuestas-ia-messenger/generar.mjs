// Genera n8n/templates/respuestas-ia-messenger.json (la plantilla que usa la web).
// Usa el mismo código de nodos y el mismo recorrido que la de WhatsApp
// (n8n/fuentes/respuestas-ia-mensajes/plantilla.mjs), que sirve para los tres
// canales: se edita y se prueba allá. Se regenera con:
//   node n8n/fuentes/respuestas-ia-messenger/generar.mjs
//
// Responde con el token de la página de Facebook (no vence: no hace falta renovarlo).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarRespuestasIA } from "../respuestas-ia-mensajes/plantilla.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
generarRespuestasIA({
  carpeta: join(aqui, "..", "respuestas-ia-mensajes"),
  destino: process.argv[2] ?? join(aqui, "..", "..", "templates", "respuestas-ia-messenger.json"),
  nombre: "Respuestas automáticas con IA por Facebook",
  canal: "messenger",
  prefijos: {
    prefijoNodos: "5e8b2d74-1c9a-4f3e-a7d6",
    prefijoCondiciones: "c4f9a1e7-6b2d-4e8c-9a3f",
    prefijoAsignaciones: "2a7e5c91-8d4b-4f6a-b1c3",
  },
});
