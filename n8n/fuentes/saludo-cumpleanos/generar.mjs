// Genera n8n/templates/saludo-cumpleanos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (y en ../mails-a-clientes): se
// prueba con probar.mjs y se regenera con:
//   node n8n/fuentes/saludo-cumpleanos/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de clientes →
// quiénes cumplen años hoy → (si hay) descarta a los ya saludados → un mail a
// cada uno → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarMailsAClientes } from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
generarMailsAClientes({
  aqui,
  destino: process.argv[2] ?? join(aqui, "..", "..", "templates", "saludo-cumpleanos.json"),
  nombre: "Saludo de cumpleaños",
  prefijos: {
    prefijoNodos: "3b8d5e21-6c4a-4f7e-a9d2",
    prefijoCondiciones: "b4e7a1c9-5d3f-4b8e-9c6a",
    prefijoAsignaciones: "8e1f4a7c-2d9b-4e5a-b3c8",
  },
  disparador: { nombre: "Todos los días a la hora elegida", regla: { triggerAtHour: "%%config.hora.numero%%" } },
  campos: [
    ["planilla", "%%config.planillaClientes.id%%", "string"],
    ["gid", "%%config.planillaClientes.gid%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ],
  leer: "Leer la planilla de clientes",
  datosLeer: "Leer los clientes",
  // Mails promocionales: con el link de baja y sin los que se dieron de baja.
  promocional: true,
});
