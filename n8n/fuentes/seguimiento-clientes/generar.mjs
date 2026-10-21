// Genera n8n/templates/seguimiento-clientes.json (la plantilla que usa la web).
// El código de los nodos Code vive en los .js de esta carpeta: se edita ahí,
// se prueba con probar.mjs y se regenera la plantilla con:
//   node n8n/fuentes/seguimiento-clientes/generar.mjs
//
// Recorrido: la web recibe el formulario (app/api/formularios) y llama al
// webhook → se avisa al vendedor (primero: así el contacto nunca se pierde) →
// se guarda en la planilla de clientes → bienvenida al contacto → Historial.
// Si la planilla falla, se sigue igual y el Historial lo cuenta.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, enCadena, google, mail, reintentar, revisar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "seguimiento-clientes.json");

const { nodo, fila, codigoNodo, datos } = armador(aqui, {
  prefijoNodos: "4b8e1f27-6c3d-4a9b-9e2f",
  prefijoCondiciones: "8d2c5a19-1f4e-4b7c-a3d6",
  prefijoAsignaciones: "2e9a7c43-5b1d-4f8e-b6c2",
});
const contacto = (campo) => `$('Datos del contacto').first().json.${campo}`;
const sigueSiFalla = { onError: "continueErrorOutput" };

const nodos = [
  nodo("Nuevo contacto", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    responseMode: "onReceived",
    options: {},
  }, { y: 100, webhookId: "%%automatizacion.id%%" }),
  datos(240, [
    ["planilla", "%%config.planillaClientes.id%%", "string"],
    ["gid", "%%config.planillaClientes.gid%%", "string"],
    ["emailVendedor", "%%config.emailVendedor%%", "string"],
    ["asunto", "%%config.asuntoBienvenida%%", "string"],
    ["texto", "%%config.textoBienvenida%%", "string"],
    ["empresa", "%%empresa.nombre%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Datos del contacto", 480, "datos-contacto.js"),
  nodo("Avisar al vendedor", "n8n-nodes-base.gmail", 2.1, 720,
    mail(`={{ ${config("emailVendedor")} }}`, "={{ $json.asuntoAviso }}", "={{ $json.aviso }}", {
      replyTo: "={{ $json.email }}",
    }),
    { ...reintentar, credentials: cred.gmail }),
  nodo("Leer la planilla de clientes", "n8n-nodes-base.httpRequest", 4.2, 960,
    google("sheets", "GET", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} }}`, {
      ...consulta({ fields: "sheets.properties(sheetId,title)" }),
    }), { ...reintentar, ...sigueSiFalla, credentials: cred.sheets }),
  codigoNodo("Elegir la pestaña", 1200, "elegir-pestania.js"),
  nodo("Leer los encabezados", "n8n-nodes-base.httpRequest", 4.2, 1440,
    google("sheets", "GET",
      `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values/' + encodeURIComponent($json.hoja + '!1:1') }}`),
    { ...reintentar, ...sigueSiFalla, credentials: cred.sheets }),
  codigoNodo("Armar la fila", 1680, "armar-fila.js"),
  nodo("Guardar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 1920,
    google("sheets", "POST",
      `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values/' + encodeURIComponent($json.hoja + '!A1') + ':append' }}`,
      {
        // RAW: lo que escriban en el formulario se guarda como texto, nunca como fórmula.
        ...consulta({ valueInputOption: "RAW", insertDataOption: "INSERT_ROWS" }),
        ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
      }),
    { ...reintentar, ...sigueSiFalla, credentials: cred.sheets }),
  codigoNodo("La planilla falló", 1920, "planilla-fallo.js", false, { y: 300 }),
  nodo("Mandar la bienvenida", "n8n-nodes-base.gmail", 2.1, 2160,
    mail(`={{ ${contacto("email")} }}`, `={{ ${contacto("asuntoBienvenida")} }}`, `={{ ${contacto("bienvenida")} }}`, {
      senderName: `={{ ${config("empresa")} }}`,
    }),
    { ...reintentar, credentials: cred.gmail }),
  codigoNodo("Armar el detalle", 2400, "armar-detalle.js"),
  nodo("Registrar en el historial", "n8n-nodes-base.httpRequest", 4.2, 2640,
    alWeb("%%motor.callbackUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      resultado: "={{ $json.resultado }}",
      detalle: "={{ $json.detalle }}",
      n8n_ejecucion_id: "={{ $execution.id }}",
    }),
    reintentar),
);

const connections = {};
enCadena(connections, [
  "Nuevo contacto", "Datos de la configuración", "Datos del contacto", "Avisar al vendedor",
  "Leer la planilla de clientes",
]);
Object.assign(connections, {
  // Nodos con «continueErrorOutput»: salida 0 = bien, salida 1 = error.
  "Leer la planilla de clientes": salidas(a("Elegir la pestaña"), a("La planilla falló")),
  "Elegir la pestaña": salidas(a("Leer los encabezados")),
  "Leer los encabezados": salidas(a("Armar la fila"), a("La planilla falló")),
  "Armar la fila": salidas(a("Guardar en la planilla")),
  "Guardar en la planilla": salidas(a("Mandar la bienvenida"), a("La planilla falló")),
  "La planilla falló": salidas(a("Mandar la bienvenida")),
  "Mandar la bienvenida": salidas(a("Armar el detalle")),
  "Armar el detalle": salidas(a("Registrar en el historial")),
});

revisar(nodos, connections);

const plantilla = {
  name: "Seguimiento de clientes nuevos",
  nodes: nodos,
  connections,
  settings: { executionOrder: "v1", timezone: "America/Argentina/Buenos_Aires" },
};
writeFileSync(destino, JSON.stringify(plantilla, null, 2) + "\n", "utf8");
console.log(`Escrita ${destino}: ${nodos.length} nodos`);
