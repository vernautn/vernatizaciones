// Genera n8n/templates/pedido-resena.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (y en ../mails-a-clientes): se
// prueba con probar.mjs y se regenera con:
//   node n8n/fuentes/pedido-resena/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de ventas → los
// clientes que compraron hace «días después» → (si hay) descarta a los que ya
// se les pidió → un mail a cada uno → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarMailsAClientes } from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
generarMailsAClientes({
  aqui,
  destino: process.argv[2] ?? join(aqui, "..", "..", "templates", "pedido-resena.json"),
  nombre: "Pedido de reseña",
  prefijos: {
    prefijoNodos: "6e2a9c41-8b5d-4a3f-c7e1",
    prefijoCondiciones: "c3f8b2d6-1e7a-4d9c-a5b4",
    prefijoAsignaciones: "2a6d8f13-9c4e-4b7a-8d1f",
  },
  disparador: { nombre: "Todos los días a la hora elegida", regla: { triggerAtHour: "%%config.hora.numero%%" } },
  campos: [
    ["planilla", "%%config.planillaVentas.id%%", "string"],
    ["gid", "%%config.planillaVentas.gid%%", "string"],
    ["diasDespues", "%%config.diasDespues%%", "number"],
    ["link", "%%config.linkResena%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ],
  leer: "Leer la planilla de ventas",
  datosLeer: "Leer las ventas",
  // Mails promocionales: con el link de baja y sin los que se dieron de baja.
  promocional: true,
});
