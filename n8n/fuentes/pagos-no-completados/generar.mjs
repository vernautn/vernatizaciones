// Genera n8n/templates/pagos-no-completados.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/pagos-no-completados/generar.mjs
//
// Recorrido: cada 30 minutos busca los pagos de Mercado Pago de los últimos
// días → arma los rechazados (que el cliente no volvió a pagar) y los
// pendientes → descarta los ya avisados → un aviso para vos (si hay algo
// nuevo) → si elegiste escribirles, un mail a cada cliente (con el armado de
// ../mails-a-clientes) → Historial, con las claves de lo que salió.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, cred, enCadena, escribirPlantilla, mail, nodoBuscarPagosMP, nodoEjecutarAhora, nodoHistorial,
  nodosMailsAClientes, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "pagos-no-completados.json");

const constructor = armador(aqui, {
  prefijoNodos: "8a3b6c15-4d7e-4f2a-a9c1",
  prefijoCondiciones: "f6d1b4e8-5a3c-4f9d-b2e7",
  prefijoAsignaciones: "c3e7f9a5-1b4d-4a8e-9c5f",
});
const { nodo, fila, codigoNodo, si, datos } = constructor;

const nodos = [
  nodo("Cada 30 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "minutes", minutesInterval: 30 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["desde", "%%automatizacion.desde%%", "number"],
    ["cuenta", "%%mercadopago.cuenta%%", "string"],
    ["destinatarios", "%%config.destinatarios.lista%%", "string"],
    ["escribirAlCliente", "%%config.escribirAlCliente%%", "string"],
    ["link", "%%config.linkDePago%%", "string"],
    ["textoRechazado", "%%config.textoRechazado%%", "string"],
    ["textoPendiente", "%%config.textoPendiente%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Armar la búsqueda", 480, "armar-busqueda.js"),
  nodoBuscarPagosMP(nodo, {
    nombre: "Buscar los pagos",
    x: 720,
    consulta: {
      range: "date_created",
      begin_date: "={{ $json.desde }}",
      end_date: "NOW",
      sort: "date_created",
      criteria: "desc",
    },
  }),
  codigoNodo("Pagos no completados", 960, "pagos-no-completados.js"),
  nodo("Filtrar los ya avisados", "n8n-nodes-base.httpRequest", 4.2, 1200,
    alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.ids }}" }),
    reintentar),
  codigoNodo("A quiénes escribirles", 1440, "a-quienes-escribirles.js"),
  si("¿Hay que avisarte?", 1680, "={{ $json.aviso !== null }}"),
  nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 1920,
    mail(`={{ ${config("destinatarios")} }}`, "={{ $('A quiénes escribirles').first().json.aviso.asunto }}",
      "={{ $('A quiénes escribirles').first().json.aviso.texto }}"),
    // Si falla, se sigue (los mails a los clientes no dependen de este) y se reintenta en la vuelta siguiente.
    { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 0 }),
);
const mails = nodosMailsAClientes(constructor, { x: 2160, despues: "Armar el detalle" });
nodos.push(
  ...mails.nodos,
  codigoNodo("Armar el detalle", 3360, "armar-detalle.js"),
  nodoHistorial(nodo, 3600, {}, { claves: "={{ $json.claves }}" }),
);

const connections = {
  "Cada 30 minutos": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
  ...mails.connections,
};
enCadena(connections, [
  "Datos de la configuración", "Armar la búsqueda", "Buscar los pagos", "Pagos no completados", "Filtrar los ya avisados",
  "A quiénes escribirles", "¿Hay que avisarte?",
]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Hay que avisarte?": salidas(a("Avisarte"), a("¿Hay a quién escribirle?")),
  "Avisarte": salidas(a("¿Hay a quién escribirle?")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

escribirPlantilla(destino, "Pagos que no se completaron", nodos, connections);
