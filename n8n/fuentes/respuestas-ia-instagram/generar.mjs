// Genera n8n/templates/respuestas-ia-instagram.json (la plantilla que usa la web).
// Usa el mismo código de nodos y el mismo recorrido que la de WhatsApp
// (n8n/fuentes/respuestas-ia-mensajes/plantilla.mjs), que sirve para los dos
// canales: se edita y se prueba allá. Se regenera con:
//   node n8n/fuentes/respuestas-ia-instagram/generar.mjs
//
// Además, cada lunes renueva el permiso de Instagram (dura 60 días) y le pasa
// el nuevo a la web, que actualiza la credencial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarRespuestasIA } from "../respuestas-ia-mensajes/plantilla.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
generarRespuestasIA({
  carpeta: join(aqui, "..", "respuestas-ia-mensajes"),
  destino: process.argv[2] ?? join(aqui, "..", "..", "templates", "respuestas-ia-instagram.json"),
  nombre: "Respuestas automáticas con IA por Instagram",
  canal: "instagram",
  prefijos: {
    prefijoNodos: "9c3e7b21-4a8f-4d6c-b2e9",
    prefijoCondiciones: "f1a5c8e3-2b7d-4c9a-8e4f",
    prefijoAsignaciones: "7b2d9f46-3e1c-4a8b-b6d2",
  },
});
