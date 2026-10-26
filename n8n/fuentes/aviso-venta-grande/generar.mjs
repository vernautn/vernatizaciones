// Genera n8n/templates/aviso-venta-grande.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta (la búsqueda de pagos es la de
// ../pago-mercadopago-venta): se prueba con probar.mjs y se regenera con:
//   node n8n/fuentes/aviso-venta-grande/generar.mjs
//
// Recorrido: cada 5 minutos busca los pagos aprobados de los últimos días →
// se queda con los que llegan al monto elegido → descarta los ya avisados →
// un mail por cada uno → Historial.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, enCadena, escribirPlantilla, mail, nodoBuscarPagosMP, nodoEjecutarAhora, nodoHistorial,
  reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "aviso-venta-grande.json");

const { nodo, fila, codigoNodo, datos } = armador(aqui, {
  prefijoNodos: "5a1e9c63-7d4b-4f2a-b8e7",
  prefijoCondiciones: "c6d9b3f1-8a2e-4c5b-9d4f",
  prefijoAsignaciones: "8b5f2d97-6e3c-4a1b-a7d6",
});

const nodos = [
  nodo("Cada 5 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 5 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["desde", "%%automatizacion.desde%%", "number"],
    ["cuenta", "%%mercadopago.cuenta%%", "string"],
    ["montoMinimo", "%%config.montoMinimo%%", "number"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Armar la búsqueda", 480, "../pago-mercadopago-venta/armar-busqueda.js"),
  nodoBuscarPagosMP(nodo, {
    nombre: "Buscar los pagos",
    x: 720,
    consulta: {
      status: "approved",
      range: "date_approved",
      begin_date: "={{ $json.desde }}",
      end_date: "NOW",
      sort: "date_approved",
      criteria: "desc",
    },
  }),
  codigoNodo("Pagos encontrados", 960, "../pago-mercadopago-venta/pagos-encontrados.js"),
  codigoNodo("Ventas grandes", 1200, "ventas-grandes.js"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1440,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    reintentar),
  codigoNodo("Un aviso por venta", 1680, "un-aviso-por-venta.js"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 1920,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $json.asunto }}", "={{ $json.texto }}"),
    // Si falla uno, siguen los demás (y ese se reintenta en la vuelta siguiente).
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail }),
  codigoNodo("Resultado de los avisos", 2160, "resultado-avisos.js"),
  nodoHistorial(nodo, 2400, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada 5 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, [
  "Datos de la configuración", "Armar la búsqueda", "Buscar los pagos", "Pagos encontrados", "Ventas grandes",
  "Filtrar los ya avisados", "Un aviso por venta", "Avisarte", "Resultado de los avisos", "Registrar en el historial",
]);

escribirPlantilla(destino, "Aviso de venta grande", nodos, connections);
