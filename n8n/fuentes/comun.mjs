// Ayudas compartidas por los generadores de plantillas (n8n/fuentes/*/generar.mjs).
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const reintentar = { retryOnFail: true, maxTries: 3, waitBetweenTries: 5000 };

/** Opción del nodo HTTP para mandar los pedidos de a uno, con una pausa entre cada uno. */
export const deAUno = (ms) => ({ batching: { batch: { batchSize: 1, batchInterval: ms } } });

/** Expresión que lee un dato del nodo «Datos de la configuración». */
export const config = (campo) => `$('Datos de la configuración').first().json.${campo}`;

/** Credenciales de la empresa (se completan al armar el workflow, ver lib/n8n/motor.ts). */
export const cred = {
  gmail: { gmailOAuth2: { id: "%%google.credencialGmail%%", name: "Gmail" } },
  sheets: { googleSheetsOAuth2Api: { id: "%%google.credencialSheets%%", name: "Google Sheets" } },
  drive: { googleDriveOAuth2Api: { id: "%%google.credencialDrive%%", name: "Google Drive" } },
  ia: { httpHeaderAuth: { id: "%%motor.credencialIA%%", name: "IA" } },
  mercadoPago: { oAuth2Api: { id: "%%mercadopago.credencial%%", name: "Mercado Pago" } },
  whatsapp: { httpHeaderAuth: { id: "%%whatsapp.credencial%%", name: "WhatsApp" } },
  instagram: { httpQueryAuth: { id: "%%instagram.credencial%%", name: "Instagram" } },
};

/** Parámetros de un nodo HTTP que llama a una API de Google con la credencial de la empresa. */
export function google(tipo, metodo, url, extra = {}) {
  return {
    method: metodo,
    url,
    authentication: "predefinedCredentialType",
    nodeCredentialType: { gmail: "gmailOAuth2", sheets: "googleSheetsOAuth2Api", drive: "googleDriveOAuth2Api" }[tipo],
    ...extra,
    options: extra.options ?? {},
  };
}

export const consulta = (pares) => ({
  sendQuery: true,
  queryParameters: { parameters: Object.entries(pares).map(([name, value]) => ({ name, value })) },
});

export const cuerpoJson = (expresion) => ({ sendBody: true, specifyBody: "json", jsonBody: expresion });

/** Parámetros de un nodo HTTP que le avisa algo a la web (con el secreto compartido). */
export const alWeb = (url, campos) => ({
  method: "POST",
  url,
  sendHeaders: true,
  headerParameters: { parameters: [{ name: "x-vz-secreto", value: "%%motor.callbackSecreto%%" }] },
  sendBody: true,
  bodyParameters: { parameters: Object.entries(campos).map(([name, value]) => ({ name, value })) },
  options: {},
});

/** Parámetros del nodo Gmail para mandar un mail de texto. */
export const mail = (para, asunto, texto, opciones = {}) => ({
  resource: "message",
  operation: "send",
  sendTo: para,
  subject: asunto,
  emailType: "text",
  message: texto,
  options: { appendAttribution: false, ...opciones },
});

// Conexiones: a("Nodo") apunta a la entrada 0; salidas(rama0, rama1) para IF y salidas de error.
export const a = (...destinos) => destinos.map((node) => ({ node, type: "main", index: 0 }));
export const salidas = (...ramas) => ({ main: ramas });

/** Une una lista de nodos en cadena (cada uno a la entrada del siguiente). */
export function enCadena(connections, nombres) {
  nombres.slice(0, -1).forEach((nombre, i) => (connections[nombre] = salidas(a(nombres[i + 1]))));
}

/**
 * Crea los nodos de una plantilla. Los ids son fijos (prefijo + número) para
 * que regenerar la plantilla no cambie nada si no cambió el código.
 */
export function armador(carpeta, { prefijoNodos, prefijoCondiciones, prefijoAsignaciones }) {
  let n = 0;
  let filaY = 0;
  const codigo = (archivo) => readFileSync(join(carpeta, archivo), "utf8").trim();

  const nodo = (name, type, typeVersion, x, parameters, extra = {}) => ({
    id: `${prefijoNodos}-${String(++n).padStart(12, "0")}`,
    name,
    type,
    typeVersion,
    position: [x, extra.y ?? filaY],
    parameters,
    ...Object.fromEntries(Object.entries(extra).filter(([k]) => k !== "y")),
  });

  return {
    nodo,
    /** Las próximas filas de nodos van a esta altura del lienzo. */
    fila: (y) => (filaY = y),
    codigoNodo: (name, x, archivo, porItem = false, extra = {}) =>
      nodo(name, "n8n-nodes-base.code", 2, x, { ...(porItem ? { mode: "runOnceForEachItem" } : {}), jsCode: codigo(archivo) }, extra),
    /** Nodo IF con una sola condición booleana. Salida 0 = sí, salida 1 = no. */
    si: (name, x, condicion, extra = {}) =>
      nodo(name, "n8n-nodes-base.if", 2.2, x, {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
          conditions: [
            {
              id: `${prefijoCondiciones}-${String(n + 1).padStart(12, "0")}`,
              leftValue: condicion,
              rightValue: "",
              operator: { type: "boolean", operation: "true", singleValue: true },
            },
          ],
          combinator: "and",
        },
        options: {},
      }, extra),
    /** Nodo Set «Datos de la configuración» con [nombre, valor, tipo]. */
    datos: (x, campos, extra = {}) =>
      nodo("Datos de la configuración", "n8n-nodes-base.set", 3.4, x, {
        assignments: {
          assignments: campos.map(([name, value, type], i) => ({
            id: `${prefijoAsignaciones}-${String(i + 1).padStart(12, "0")}`,
            name,
            value,
            type,
          })),
        },
        options: {},
      }, extra),
  };
}

/** Controles antes de escribir la plantilla. */
export function revisar(nodos, connections) {
  // Ninguna expresión puede llevar una marca %%…%% (ver lib/n8n/plantillas.ts).
  for (const x of nodos) {
    if (/"=[^"]*%%/.test(JSON.stringify(x.parameters))) throw new Error(`Marca dentro de una expresión en «${x.name}»`);
  }
  const nombres = new Set(nodos.map((x) => x.name));
  if (nombres.size !== nodos.length) throw new Error("Hay dos nodos con el mismo nombre");
  for (const [desde, { main }] of Object.entries(connections)) {
    if (!nombres.has(desde)) throw new Error(`Conexión desde un nodo que no existe: ${desde}`);
    for (const destino of main.flat()) {
      if (!nombres.has(destino.node)) throw new Error(`Conexión a un nodo que no existe: ${destino.node}`);
    }
  }
}
