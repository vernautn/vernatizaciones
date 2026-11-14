// Genera n8n/templates/publicar-facebook.json (la plantilla que usa la web).
// Usa el mismo código de nodos y el mismo recorrido que la otra red
// (n8n/fuentes/publicar-redes/plantilla.mjs): se edita y se prueba allá. Se
// regenera con:
//   node n8n/fuentes/publicar-facebook/generar.mjs
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarPublicarRedes } from "../publicar-redes/plantilla.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
generarPublicarRedes({
  carpeta: join(aqui, "..", "publicar-redes"),
  destino: process.argv[2] ?? join(aqui, "..", "..", "templates", "publicar-facebook.json"),
  nombre: "Publicaciones programadas en Facebook",
  red: "facebook",
  prefijos: { prefijoNodos: "4b9e2a63-7c1d-4e5f-b3a7", prefijoCondiciones: "a8d3f1c6-2e9b-4d4a-e7b1", prefijoAsignaciones: "6c1f8a4e-9d3b-4b2c-a5f9" },
});
