// Genera n8n/templates/publicar-instagram.json (la plantilla que usa la web).
// Usa el mismo código de nodos y el mismo recorrido que la otra red
// (n8n/fuentes/publicar-redes/plantilla.mjs): se edita y se prueba allá. Se
// regenera con:
//   node n8n/fuentes/publicar-instagram/generar.mjs
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarPublicarRedes } from "../publicar-redes/plantilla.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
generarPublicarRedes({
  carpeta: join(aqui, "..", "publicar-redes"),
  destino: process.argv[2] ?? join(aqui, "..", "..", "templates", "publicar-instagram.json"),
  nombre: "Publicaciones programadas en Instagram",
  red: "instagram",
  prefijos: { prefijoNodos: "2d7a4e91-6b3c-4f8a-a1d5", prefijoCondiciones: "f6c2b8e4-3a9d-4c7e-b2f6", prefijoAsignaciones: "9e4a1c7d-5f2b-4a6e-c8d3" },
});
