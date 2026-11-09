// Genera n8n/templates/servicios-periodicos.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (y en ../mails-a-clientes): se
// prueba con probar.mjs y se regenera con:
//   node n8n/fuentes/servicios-periodicos/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de turnos → le
// pide a la web el link de la página de reservas → los clientes a los que les
// toca volver (según cada cuántos días se repite cada servicio) → descarta a
// los que ya les escribimos → un mail a cada uno → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarMailsAClientes } from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
generarMailsAClientes({
  aqui,
  destino: process.argv[2] ?? join(aqui, "..", "..", "templates", "servicios-periodicos.json"),
  nombre: "Servicios periódicos",
  prefijos: {
    prefijoNodos: "5b9d2e64-1f7a-4c3b-d8e2",
    prefijoCondiciones: "c7e3a1f9-4b6d-4e2a-b5c8",
    prefijoAsignaciones: "8d4f6b2a-3c9e-4a7d-e1f5",
  },
  disparador: { nombre: "Todos los días a la hora elegida", regla: { triggerAtHour: "%%config.hora.numero%%" } },
  campos: [
    ["planilla", "%%config.planillaTurnos.id%%", "string"],
    ["gid", "%%config.planillaTurnos.gid%%", "string"],
    ["servicios", "%%config.servicios%%", "string"],
    ["asunto", "%%config.asunto%%", "string"],
    ["texto", "%%config.texto%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ],
  leer: "Leer la planilla de turnos",
  datosLeer: "Leer los turnos",
  pedirLinks: true,
  // La misma planilla que el Recordatorio y la Reserva de turnos.
  pestania: "../recordatorio-turnos/elegir-pestania.js",
  // Mails promocionales: con el link de baja y sin los que se dieron de baja.
  promocional: true,
});
