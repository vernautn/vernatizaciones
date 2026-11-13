// Ayudas compartidas por los generadores de plantillas (n8n/fuentes/*/generar.mjs).
import { writeFileSync } from "node:fs";
import { leerCodigo } from "./codigo.mjs";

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
  calendar: { googleCalendarOAuth2Api: { id: "%%google.credencialCalendar%%", name: "Google Calendar" } },
  ia: { httpHeaderAuth: { id: "%%motor.credencialIA%%", name: "IA" } },
  mercadoPago: { oAuth2Api: { id: "%%mercadopago.credencial%%", name: "Mercado Pago" } },
  mercadoLibre: { oAuth2Api: { id: "%%mercadolibre.credencial%%", name: "Mercado Libre" } },
  whatsapp: { httpHeaderAuth: { id: "%%whatsapp.credencial%%", name: "WhatsApp" } },
  instagram: { httpQueryAuth: { id: "%%instagram.credencial%%", name: "Instagram" } },
  messenger: { httpQueryAuth: { id: "%%messenger.credencial%%", name: "Facebook" } },
};

/** Parámetros de un nodo HTTP que llama a una API de Google con la credencial de la empresa. */
export function google(tipo, metodo, url, extra = {}) {
  return {
    method: metodo,
    url,
    authentication: "predefinedCredentialType",
    nodeCredentialType: {
      gmail: "gmailOAuth2",
      sheets: "googleSheetsOAuth2Api",
      drive: "googleDriveOAuth2Api",
      calendar: "googleCalendarOAuth2Api",
    }[tipo],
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

/**
 * Parámetros del nodo Gmail para mandar un mail de texto. Sale con el nombre
 * que tiene la cuenta de Gmail de la empresa: no usar «senderName», porque el
 * nodo lee el perfil de Gmail para armarlo y eso exige un permiso de lectura
 * (restringido) que la mayoría de las empresas no da (falla con 403).
 */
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
  const codigo = (archivo) => leerCodigo(carpeta, archivo);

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
    // Ver mail(): con solo «enviar mails», el nombre de remitente hace fallar el envío.
    if (x.parameters?.options?.senderName) throw new Error(`«${x.name}» usa senderName (ver mail() en comun.mjs)`);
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

// --- Piezas que se repiten en las plantillas ---

/** El webhook «Ejecutar ahora» (lo usa la web para disparar la automatización sin esperar el horario). */
export const nodoEjecutarAhora = (nodo, extra = {}) =>
  nodo("Ejecutar ahora", "n8n-nodes-base.webhook", 2, 0, {
    httpMethod: "POST",
    path: "%%motor.webhookRuta%%",
    responseMode: "onReceived",
    options: {},
  }, { y: 200, webhookId: "%%automatizacion.id%%", ...extra });

/**
 * Los tres nodos para leer una planilla: sus pestañas, «Elegir la pestaña»
 * (archivo propio de cada plantilla) y los valores, con fechas como número de
 * serie y montos como número. Usa «planilla» de «Datos de la configuración».
 */
export function nodosPlanilla({ nodo, codigoNodo }, { x, leer, datos, pestania = "elegir-pestania.js" }) {
  const url = (resto) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")}${resto} }}`;
  return [
    nodo(leer, "n8n-nodes-base.httpRequest", 4.2, x,
      google("sheets", "GET", url(""), { ...consulta({ fields: "sheets.properties(sheetId,title)" }) }),
      { ...reintentar, credentials: cred.sheets }),
    codigoNodo("Elegir la pestaña", x + 240, pestania),
    nodo(datos, "n8n-nodes-base.httpRequest", 4.2, x + 480,
      google("sheets", "GET", url(" + '/values/' + encodeURIComponent($json.hoja + '!A1:Z5000')"), {
        ...consulta({ valueRenderOption: "UNFORMATTED_VALUE", dateTimeRenderOption: "SERIAL_NUMBER" }),
      }),
      { ...reintentar, credentials: cred.sheets }),
  ];
}

/**
 * «Leer las planillas»: una lectura por item ({ id } de la planilla), con todas
 * sus pestañas y valores (ver ayudas/grilla.js). Sale un item por planilla, en
 * el mismo orden.
 */
export const nodoLeerPlanillas = (nodo, x, extra = {}) =>
  nodo("Leer las planillas", "n8n-nodes-base.httpRequest", 4.2, x,
    google("sheets", "GET", "={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + $json.id }}", {
      ...consulta({
        includeGridData: "true",
        fields: "sheets(properties(sheetId,title),data(rowData(values(formattedValue,effectiveValue))))",
      }),
    }),
    { ...reintentar, credentials: cred.sheets, ...extra });

/**
 * «Pedir las bajas»: antes de mandar mails promocionales, la web devuelve el
 * link de baja de cada destinatario y quiénes ya se dieron de baja
 * (/api/n8n/suscripciones). El código lo usa con «// @incluir bajas»
 * (conBaja). `mails` es una expresión que da la lista de mails.
 */
export const nodoPedirBajas = (nodo, x, mails, extra = {}) =>
  nodo("Pedir las bajas", "n8n-nodes-base.httpRequest", 4.2, x,
    alWeb("%%motor.suscripcionesUrl%%", { automatizacion_id: "%%automatizacion.id%%", mails: `={{ (${mails}).join(',') }}` }),
    { ...reintentar, ...extra });

/** «Registrar en el historial»: manda resultado y detalle (y, si hay, las claves de lo que ya se procesó). */
export const nodoHistorial = (nodo, x, extra = {}, campos = {}) =>
  nodo("Registrar en el historial", "n8n-nodes-base.httpRequest", 4.2, x,
    alWeb("%%motor.callbackUrl%%", {
      automatizacion_id: "%%automatizacion.id%%",
      resultado: "={{ $json.resultado }}",
      detalle: "={{ $json.detalle }}",
      n8n_ejecucion_id: "={{ $execution.id }}",
      ...campos,
    }),
    { ...reintentar, ...extra });

/** Revisa la plantilla y la escribe en n8n/templates. */
export function escribirPlantilla(destino, name, nodos, connections) {
  revisar(nodos, connections);
  const plantilla = { name, nodes: nodos, connections, settings: { executionOrder: "v1", timezone: "America/Argentina/Buenos_Aires" } };
  writeFileSync(destino, JSON.stringify(plantilla, null, 2) + "\n", "utf8");
  console.log(`Escrita ${destino}: ${nodos.length} nodos`);
}

/**
 * Para las automatizaciones que escriben a clientes: después de «A quiénes
 * escribirles» (un item con candidatos: [{ clave, para, asunto, texto, nombre }]
 * e ids: las claves separadas por comas), se descartan los que ya se mandaron
 * (/api/n8n/nuevos), sale un mail por cliente y se junta el resultado. El código compartido está en
 * n8n/fuentes/mails-a-clientes. Devuelve los nodos y sus conexiones; el «no» del
 * IF y «Resultado de los envíos» siguen hacia `despues`.
 */
export function nodosMailsAClientes({ nodo, codigoNodo, si }, { x, despues, promocional = false }) {
  const nodos = [
    si("¿Hay a quién escribirle?", x, "={{ $('A quiénes escribirles').first().json.candidatos.length > 0 }}"),
    nodo("Filtrar los ya enviados", "n8n-nodes-base.httpRequest", 4.2, x + 240,
      alWeb("%%motor.nuevosUrl%%", {
        automatizacion_id: "%%automatizacion.id%%",
        claves: "={{ $('A quiénes escribirles').first().json.ids }}",
      }),
      { ...reintentar, y: 0 }),
    // Mails promocionales: el link de baja de cada uno y sin los que se dieron de baja.
    ...(promocional ? [nodoPedirBajas(nodo, x + 360, "$('A quiénes escribirles').first().json.candidatos.map((c) => c.para)", { y: -150 })] : []),
    codigoNodo("Un mail por cliente", x + 480, "../mails-a-clientes/un-mail-por-cliente.js", false, { y: 0 }),
    nodo("Mandar los mails", "n8n-nodes-base.gmail", 2.1, x + 720,
      mail("={{ $json.para }}", "={{ $json.asunto }}", "={{ $json.texto }}"),
      // Si falla uno, siguen los demás (y ese se reintenta en la vuelta siguiente).
      { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 0 }),
    codigoNodo("Resultado de los envíos", x + 960, "../mails-a-clientes/resultado-envios.js", false, { y: 0 }),
  ];
  const connections = {
    // IF: salida 0 = sí, salida 1 = no.
    "¿Hay a quién escribirle?": salidas(a("Filtrar los ya enviados"), a(despues)),
    "Filtrar los ya enviados": salidas(a(promocional ? "Pedir las bajas" : "Un mail por cliente")),
    ...(promocional ? { "Pedir las bajas": salidas(a("Un mail por cliente")) } : {}),
    "Un mail por cliente": salidas(a("Mandar los mails")),
    "Mandar los mails": salidas(a("Resultado de los envíos")),
    "Resultado de los envíos": salidas(a(despues)),
  };
  return { nodos, connections };
}

/**
 * Arma una plantilla que, según un horario, lee una planilla, elige a quiénes
 * escribirles («a-quienes-escribirles.js» de la carpeta), les manda un mail a
 * cada uno (sin repetir) y anota el resultado («armar-detalle.js»).
 */
export function generarMailsAClientes({ aqui, destino, nombre, prefijos, disparador, campos, leer, datosLeer, pedirLinks = false, pestania, promocional = false }) {
  const constructor = armador(aqui, prefijos);
  const { nodo, fila, codigoNodo, datos } = constructor;
  const nodos = [
    nodo(disparador.nombre, "n8n-nodes-base.scheduleTrigger", 1.2, 0, { rule: { interval: [disparador.regla] } }, { y: 0 }),
    nodoEjecutarAhora(nodo),
    datos(240, campos, { y: 100 }),
  ];
  fila(100);
  // pedirLinks: los turnos que van en los mails («turnos-para-links.js» de la carpeta)
  // y la web devuelve el link de cada uno y el de la página de reservas (/api/n8n/turnos).
  const corrido = pedirLinks ? 480 : 0;
  nodos.push(...nodosPlanilla(constructor, { x: 480, leer, datos: datosLeer, ...(pestania ? { pestania } : {}) }));
  if (pedirLinks) {
    nodos.push(
      codigoNodo("Turnos para los links", 1200, "turnos-para-links.js"),
      nodo("Pedir los links", "n8n-nodes-base.httpRequest", 4.2, 1440,
        alWeb("%%motor.turnosUrl%%", { automatizacion_id: "%%automatizacion.id%%", turnos: "={{ JSON.stringify($json.turnos) }}" }),
        reintentar),
    );
  }
  nodos.push(codigoNodo("A quiénes escribirles", 1200 + corrido, "a-quienes-escribirles.js"));
  const mails = nodosMailsAClientes(constructor, { x: 1440 + corrido, despues: "Armar el detalle", promocional });
  nodos.push(
    ...mails.nodos,
    codigoNodo("Armar el detalle", 2640 + corrido, "armar-detalle.js"),
    nodoHistorial(nodo, 2880 + corrido, {}, { claves: "={{ $json.claves }}" }),
  );
  const connections = {
    [disparador.nombre]: salidas(a("Datos de la configuración")),
    "Ejecutar ahora": salidas(a("Datos de la configuración")),
    ...mails.connections,
  };
  enCadena(connections, [
    "Datos de la configuración", leer, "Elegir la pestaña", datosLeer,
    ...(pedirLinks ? ["Turnos para los links", "Pedir los links"] : []),
    "A quiénes escribirles", "¿Hay a quién escribirle?",
  ]);
  connections["Armar el detalle"] = salidas(a("Registrar en el historial"));
  escribirPlantilla(destino, nombre, nodos, connections);
}

/**
 * Anota tareas en la planilla de pendientes (la misma que lee el Resumen
 * diario), si la empresa la configuró. Antes tiene que correr un nodo «Qué
 * anotar» que devuelva { tareas: [{ detalle, vence }] }, y «Datos de la
 * configuración» tiene que tener «pendientes» (id de la planilla) y
 * «pendientesGid». Si algo falla, se sigue igual hacia `despues`: el detalle
 * lo cuenta con estadoTareas() (ayudas/tareas.js). El código está en
 * n8n/fuentes/tareas.
 */
export function nodosTareas({ nodo, codigoNodo, si }, { x, y = 0, despues }) {
  const url = (resto) => `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("pendientes")}${resto} }}`;
  const sigue = { onError: "continueErrorOutput" };
  const nodos = [
    si("¿Anotar tareas?", x, `={{ Boolean(${config("pendientes")}) && $('Qué anotar').first().json.tareas.length > 0 }}`, { y }),
    nodo("Leer la planilla de pendientes", "n8n-nodes-base.httpRequest", 4.2, x + 240,
      google("sheets", "GET", url(""), { ...consulta({ fields: "sheets.properties(sheetId,title)" }) }),
      { ...reintentar, ...sigue, credentials: cred.sheets, y }),
    codigoNodo("Elegir la pestaña de pendientes", x + 480, "../tareas/elegir-pestania.js", false, { ...sigue, y }),
    nodo("Leer los títulos de pendientes", "n8n-nodes-base.httpRequest", 4.2, x + 720,
      google("sheets", "GET", url(" + '/values/' + encodeURIComponent($json.hoja + '!1:1')")),
      { ...reintentar, ...sigue, credentials: cred.sheets, y }),
    codigoNodo("Armar las tareas", x + 960, "../tareas/armar-filas.js", false, { y }),
    nodo("Anotar en pendientes", "n8n-nodes-base.httpRequest", 4.2, x + 1200,
      google("sheets", "POST", url(" + '/values/' + encodeURIComponent($json.hoja + '!A1') + ':append'"), {
        // USER_ENTERED: las fechas quedan como fechas (los textos van sin fórmulas, ver ayudas/tareas.js).
        ...consulta({ valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS" }),
        ...cuerpoJson("={{ JSON.stringify($json.cuerpo) }}"),
      }),
      { ...reintentar, ...sigue, credentials: cred.sheets, y }),
    codigoNodo("Las tareas fallaron", x + 1200, "../tareas/fallaron.js", false, { y: y + 200 }),
  ];
  const connections = {
    // IF: salida 0 = sí, salida 1 = no. Con «continueErrorOutput»: salida 0 = bien, salida 1 = error.
    "¿Anotar tareas?": salidas(a("Leer la planilla de pendientes"), a(despues)),
    "Leer la planilla de pendientes": salidas(a("Elegir la pestaña de pendientes"), a("Las tareas fallaron")),
    "Elegir la pestaña de pendientes": salidas(a("Leer los títulos de pendientes"), a("Las tareas fallaron")),
    "Leer los títulos de pendientes": salidas(a("Armar las tareas"), a("Las tareas fallaron")),
    "Armar las tareas": salidas(a("Anotar en pendientes")),
    "Anotar en pendientes": salidas(a(despues), a("Las tareas fallaron")),
    "Las tareas fallaron": salidas(a(despues)),
  };
  return { nodos, connections };
}

/** Los campos de «Datos de la configuración» para nodosTareas. */
export const datosTareas = [
  ["pendientes", "%%config.planillaPendientes.id%%", "string"],
  ["pendientesGid", "%%config.planillaPendientes.gid%%", "string"],
];

/** El pedido a Gemini (API generateContent) con lo que arma el nodo anterior en `campo`. */
export const MODELO_IA = "gemini-3.1-flash-lite";
export const nodoIA = (nodo, name, x, campo, extra = {}) =>
  nodo(name, "n8n-nodes-base.httpRequest", 4.2, x, {
    method: "POST",
    url: `https://generativelanguage.googleapis.com/v1beta/models/${MODELO_IA}:generateContent`,
    authentication: "genericCredentialType",
    genericAuthType: "httpHeaderAuth",
    ...cuerpoJson(`={{ JSON.stringify($json.${campo}) }}`),
    options: { timeout: 60000 },
    // Gemini a veces responde «alta demanda» (503): se insiste un poco más.
  }, { ...reintentar, maxTries: 5, onError: "continueErrorOutput", credentials: cred.ia, ...extra });

/**
 * Busca pagos en Mercado Pago con la credencial de la empresa, de a 50 y
 * hasta `paginas` páginas (sale una página de resultados por item).
 */
export function nodoBuscarPagosMP(nodo, { nombre, x, consulta: pares, paginas = 10, extra = {} }) {
  const PAGINA = 50;
  return nodo(nombre, "n8n-nodes-base.httpRequest", 4.2, x, {
    method: "GET",
    url: "https://api.mercadopago.com/v1/payments/search",
    authentication: "genericCredentialType",
    genericAuthType: "oAuth2Api",
    ...consulta({ ...pares, limit: String(PAGINA) }),
    options: {
      pagination: {
        pagination: {
          paginationMode: "updateAParameterInEachRequest",
          parameters: { parameters: [{ type: "qs", name: "offset", value: `={{ $pageCount * ${PAGINA} }}` }] },
          paginationCompleteWhen: "other",
          completeExpression: `={{ ($response.body.results ?? []).length < ${PAGINA} }}`,
          limitPagesFetched: true,
          maxRequests: paginas,
        },
      },
    },
  }, { ...reintentar, credentials: cred.mercadoPago, ...extra });
}
