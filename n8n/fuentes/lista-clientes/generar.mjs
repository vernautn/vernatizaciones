// Genera n8n/templates/lista-clientes.json (la plantilla que usa la web).
// El código de los nodos vive en esta carpeta: se prueba con probar.mjs y se
// regenera con:
//   node n8n/fuentes/lista-clientes/generar.mjs
//
// Recorrido: cada una hora lee la planilla de la lista y las de donde salen
// los clientes (contactos del formulario y ventas) → si la empresa lo eligió,
// le pide a la web quiénes escribieron por WhatsApp o Instagram → calcula qué
// clientes agregar y qué datos actualizar → los escribe → Historial (solo si
// hubo cambios, o si se disparó a mano).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, enCadena, escribirPlantilla, google, nodoEjecutarAhora,
  nodoHistorial, nodoLeerPlanillas, reintentar, salidas,
} from "../comun.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] ?? join(aqui, "..", "..", "templates", "lista-clientes.json");

const { nodo, fila, codigoNodo, si, datos } = armador(aqui, {
  prefijoNodos: "1d7b4e93-5a2c-4f6e-b8a1",
  prefijoCondiciones: "c4a9e6b2-7d1f-4c3a-9e5b",
  prefijoAsignaciones: "8b3f5d17-9e6a-4a2c-b4d8",
});
const cambios = (campo) => `$('Calcular los cambios').first().json.${campo}`;
const lista = (resto) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planillaLista")}${resto} }}`;

const nodos = [
  nodo("Cada una hora", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
    rule: { interval: [{ field: "hours", hoursInterval: 1 }] },
  }, { y: 0 }),
  nodoEjecutarAhora(nodo),
  datos(240, [
    ["planillaLista", "%%config.planillaLista.id%%", "string"],
    ["gidLista", "%%config.planillaLista.gid%%", "string"],
    ["planillaContactos", "%%config.planillaContactos.id%%", "string"],
    ["gidContactos", "%%config.planillaContactos.gid%%", "string"],
    ["planillaVentas", "%%config.planillaVentas.id%%", "string"],
    ["gidVentas", "%%config.planillaVentas.gid%%", "string"],
    ["incluirMensajes", "%%config.incluirMensajes%%", "string"],
  ], { y: 100 }),
];
fila(100);
nodos.push(
  codigoNodo("Planillas a leer", 480, "planillas-a-leer.js"),
  nodoLeerPlanillas(nodo, 720),
  si("¿Sumar los mensajes?", 960, `={{ ${config("incluirMensajes")} === 'si' }}`),
  // Una sola vez (entran tantos items como planillas leídas).
  nodo("Contactos de los mensajes", "n8n-nodes-base.httpRequest", 4.2, 1200,
    alWeb("%%motor.contactosUrl%%", { automatizacion_id: "%%automatizacion.id%%" }),
    { ...reintentar, executeOnce: true, y: 0 }),
  codigoNodo("Calcular los cambios", 1440, "calcular-cambios.js"),
  si("¿Hay datos para actualizar?", 1680, `={{ ${cambios("actualizar.length")} > 0 }}`),
  nodo("Actualizar la lista", "n8n-nodes-base.httpRequest", 4.2, 1920,
    google("sheets", "POST", lista(" + '/values:batchUpdate'"), {
      ...cuerpoJson(`={{ JSON.stringify({ valueInputOption: 'USER_ENTERED', data: ${cambios("actualizar")} }) }}`),
    }),
    { ...reintentar, credentials: cred.sheets, y: 0 }),
  si("¿Hay clientes nuevos?", 2160, `={{ ${cambios("agregar.length")} > 0 }}`),
  nodo("Agregar los clientes nuevos", "n8n-nodes-base.httpRequest", 4.2, 2400,
    google("sheets", "POST", lista(` + '/values/' + encodeURIComponent(${cambios("hoja")} + '!A1') + ':append'`), {
      ...consulta({ valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS" }),
      ...cuerpoJson(`={{ JSON.stringify({ values: ${cambios("agregar")} }) }}`),
    }),
    { ...reintentar, credentials: cred.sheets, y: 0 }),
  codigoNodo("Armar el detalle", 2640, "armar-detalle.js"),
  si("¿Hay que anotarlo?", 2880, "={{ $json.registrar }}"),
  nodoHistorial(nodo, 3120, { y: 0 }),
);

const connections = {
  "Cada una hora": salidas(a("Datos de la configuración")),
  "Ejecutar ahora": salidas(a("Datos de la configuración")),
};
enCadena(connections, ["Datos de la configuración", "Planillas a leer", "Leer las planillas", "¿Sumar los mensajes?"]);
Object.assign(connections, {
  // IF: salida 0 = sí, salida 1 = no.
  "¿Sumar los mensajes?": salidas(a("Contactos de los mensajes"), a("Calcular los cambios")),
  "Contactos de los mensajes": salidas(a("Calcular los cambios")),
  "Calcular los cambios": salidas(a("¿Hay datos para actualizar?")),
  "¿Hay datos para actualizar?": salidas(a("Actualizar la lista"), a("¿Hay clientes nuevos?")),
  "Actualizar la lista": salidas(a("¿Hay clientes nuevos?")),
  "¿Hay clientes nuevos?": salidas(a("Agregar los clientes nuevos"), a("Armar el detalle")),
  "Agregar los clientes nuevos": salidas(a("Armar el detalle")),
  "Armar el detalle": salidas(a("¿Hay que anotarlo?")),
  "¿Hay que anotarlo?": salidas(a("Registrar en el historial"), []),
});

escribirPlantilla(destino, "Lista de clientes al día", nodos, connections);
