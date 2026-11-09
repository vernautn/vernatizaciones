// Genera n8n/templates/recordatorio-turnos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (y en ../mails-a-clientes): se
// prueba con probar.mjs y se regenera con:
//   node n8n/fuentes/recordatorio-turnos/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de turnos → le
// pide a la web el link de cada turno de mañana (si la empresa tiene la página
// de reservas) → los de mañana que no están cancelados y, si la empresa lo
// pidió, los de ayer (el mensaje de después del turno) → (si hay) descarta los
// ya mandados → un mail a cada cliente → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarMailsAClientes } from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
generarMailsAClientes({
  aqui,
  destino: process.argv[2] ?? join(aqui, "..", "..", "templates", "recordatorio-turnos.json"),
  nombre: "Recordatorio de turnos",
  prefijos: {
    prefijoNodos: "4d7b1e93-2f6c-4e8a-b9c3",
    prefijoCondiciones: "e9a2c5f7-3b8d-4c1e-b6a8",
    prefijoAsignaciones: "5c8e2b74-6d1a-4f9e-a2c7",
  },
  disparador: { nombre: "Todos los días a la hora elegida", regla: { triggerAtHour: "%%config.hora.numero%%" } },
  campos: [
    ["planilla", "%%config.planillaTurnos.id%%", "string"],
    ["gid", "%%config.planillaTurnos.gid%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["despues", "%%config.despues%%", "string"],
    ["asuntoDespues", "%%config.asuntoDespues%%", "string"],
    ["textoDespues", "%%config.textoDespues%%", "string"],
    ["linkResena", "%%config.linkResena%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ],
  leer: "Leer la planilla de turnos",
  datosLeer: "Leer los turnos",
  pedirLinks: true,
});
