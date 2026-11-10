// Genera n8n/templates/etapas-cliente.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (y en ../mails-a-clientes): se
// prueba con probar.mjs y se regenera con:
//   node n8n/fuentes/etapas-cliente/generar.mjs
//
// Recorrido: todos los días a la hora elegida lee la planilla de ventas → los
// clientes que acaban de pasar a otra etapa (primera compra, frecuente, VIP)
// → descarta a los que ya les escribimos y a los que se dieron de baja → un
// mail a cada uno (con el link de baja) → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarMailsAClientes } from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
generarMailsAClientes({
  aqui,
  destino: process.argv[2] ?? join(aqui, "..", "..", "templates", "etapas-cliente.json"),
  nombre: "Etapas del cliente",
  prefijos: {
    prefijoNodos: "2d7f4a19-8b3e-4c6d-e9a2",
    prefijoCondiciones: "f6b1d8e3-5c2a-4b7f-a4d9",
    prefijoAsignaciones: "a8e5c2f7-9d4b-4e1a-b6c3",
  },
  disparador: { nombre: "Todos los días a la hora elegida", regla: { triggerAtHour: "%%config.hora.numero%%" } },
  campos: [
    ["planilla", "%%config.planillaVentas.id%%", "string"],
    ["gid", "%%config.planillaVentas.gid%%", "string"],
    ["diasBienvenida", "%%config.diasBienvenida%%", "number"],
    ["asuntoPrimera", "%%config.asuntoPrimera%%", "string"],
    ["textoPrimera", "%%config.textoPrimera%%", "string"],
    ["comprasFrecuente", "%%config.comprasFrecuente%%", "number"],
    ["asuntoFrecuente", "%%config.asuntoFrecuente%%", "string"],
    ["textoFrecuente", "%%config.textoFrecuente%%", "string"],
    ["montoVip", "%%config.montoVip%%", "number"],
    ["asuntoVip", "%%config.asuntoVip%%", "string"],
    ["textoVip", "%%config.textoVip%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ],
  leer: "Leer la planilla de ventas",
  datosLeer: "Leer las ventas",
  pestania: "../pago-mercadopago-venta/elegir-pestania.js",
  // Mails promocionales: con el link de baja y sin los que se dieron de baja.
  promocional: true,
});
