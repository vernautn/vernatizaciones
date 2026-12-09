// Arma las plantillas de Publicaciones programadas (Instagram y Facebook): el
// mismo recorrido y el mismo código (los .js de esta carpeta); cambia cómo se
// publica.
//
// Recorrido (cada 15 minutos, o con «Probar ahora»): lee la planilla de
// publicaciones → qué publicar ahora en esta red y qué imágenes de las
// próximas 24 horas revisar → la web dice qué ya se hizo → arriba, se revisan
// las imágenes (que el link abra una foto); abajo, se publica → Resultado:
// anota «Publicada en …» en la planilla, avisa por mail lo que falló o no
// abre, y lo cuenta en el Historial (solo si pasó algo).
import {
  a, alWeb, armador, config, consulta, cred, cuerpoJson, deAUno, enCadena, escribirPlantilla, google, mail,
  nodoEjecutarAhora, nodoHistorial, nodoLeerPlanillas, reintentar, salidas,
} from "../comun.mjs";

/** Versión de la API de Meta: la misma que lib/whatsapp/api.ts. */
const VERSION_GRAPH = "v26.0";

/** red: "instagram" | "facebook". carpeta: donde está el código de los nodos (esta). */
export function generarPublicarRedes({ carpeta, destino, nombre, prefijos, red }) {
  const constructor = armador(carpeta, prefijos);
  const { nodo, fila, codigoNodo, si, datos } = constructor;
  const resultado = (campo) => `$('Resultado').first().json.${campo}`;
  const instagram = red === "instagram";

  const nodos = [
    nodo("Cada 15 minutos", "n8n-nodes-base.scheduleTrigger", 1.2, 0, {
      rule: { interval: [{ field: "minutes", minutesInterval: 15 }] },
    }, { y: 0 }),
    nodoEjecutarAhora(nodo),
    datos(240, [
      ["red", red, "string"],
      ["planilla", "%%config.planillaPublicaciones.id%%", "string"],
      ["gid", "%%config.planillaPublicaciones.gid%%", "string"],
      ["hora", "%%config.hora%%", "string"],
      ["emailAviso", "%%config.emailAviso%%", "string"],
      ["empresa", "%%empresa.nombre%%", "string"],
    ], { y: 100 }),
  ];
  fila(100);
  nodos.push(
    codigoNodo("Planilla a leer", 480, "../precios-dolar/planilla-a-leer.js"),
    nodoLeerPlanillas(nodo, 720),
    codigoNodo("Qué publicar", 960, "que-publicar.js"),
    si("¿Hay algo para hacer?", 1200, "={{ $json.claves !== '' }}"),
    nodo("Filtrar los ya hechos", "n8n-nodes-base.httpRequest", 4.2, 1440,
      alWeb("%%motor.nuevosUrl%%", { automatizacion_id: "%%automatizacion.id%%", claves: "={{ $json.claves }}" }),
      { ...reintentar, y: 0 }),
  );

  // Arriba (corre primero): revisar las imágenes de las próximas publicaciones.
  fila(-200);
  nodos.push(
    codigoNodo("Imágenes a revisar", 1680, "imagenes-a-revisar.js"),
    // Solo se mira si el link responde con una imagen (respuesta completa, sin JSON y sin cortar por errores).
    nodo("Revisar la imagen", "n8n-nodes-base.httpRequest", 4.2, 1920, {
      method: "HEAD",
      url: "={{ $json.imagen }}",
      options: {
        timeout: 15000,
        redirect: { redirect: { followRedirects: true, maxRedirects: 5 } },
        response: { response: { fullResponse: true, neverError: true, responseFormat: "text" } },
      },
    }, { onError: "continueRegularOutput" }),
  );

  // Abajo: publicar.
  fila(200);
  const publicar = instagram
    ? [
        // Instagram publica en dos pasos: arma la publicación con la imagen y después la publica.
        // Con el token de la página vinculada (inicio de sesión de Facebook), sobre el id de la cuenta.
        nodo("Crear la publicación", "n8n-nodes-base.httpRequest", 4.2, 2160, {
          method: "POST",
          url: `https://graph.facebook.com/${VERSION_GRAPH}/%%instagram.cuenta%%/media`,
          authentication: "genericCredentialType",
          genericAuthType: "httpQueryAuth",
          ...cuerpoJson("={{ JSON.stringify({ image_url: $json.imagen, caption: $json.texto }) }}"),
          options: deAUno(2000),
        }, { ...reintentar, onError: "continueRegularOutput", credentials: cred.instagram }),
        nodo("Publicar", "n8n-nodes-base.httpRequest", 4.2, 2400, {
          method: "POST",
          url: `https://graph.facebook.com/${VERSION_GRAPH}/%%instagram.cuenta%%/media_publish`,
          authentication: "genericCredentialType",
          genericAuthType: "httpQueryAuth",
          ...consulta({ creation_id: "={{ $json.id ?? '' }}" }),
          options: deAUno(2000),
        }, { ...reintentar, onError: "continueRegularOutput", credentials: cred.instagram }),
      ]
    : [
        // Con imagen, una foto con su texto; sin imagen, una publicación de texto. Con el token de la página.
        nodo("Publicar", "n8n-nodes-base.httpRequest", 4.2, 2160, {
          method: "POST",
          url: `={{ 'https://graph.facebook.com/${VERSION_GRAPH}/me/' + ($json.imagen ? 'photos' : 'feed') }}`,
          authentication: "genericCredentialType",
          genericAuthType: "httpQueryAuth",
          ...cuerpoJson("={{ JSON.stringify($json.imagen ? { url: $json.imagen, caption: $json.texto } : { message: $json.texto }) }}"),
          options: deAUno(2000),
        }, { ...reintentar, onError: "continueRegularOutput", credentials: cred.messenger }),
      ];
  nodos.push(
    codigoNodo("Para publicar", 1680, "para-publicar.js"),
    si("¿Hay para publicar?", 1920, "={{ !$json.nada }}"),
    ...publicar,
  );
  fila(400);
  nodos.push(
    codigoNodo("Resultado", 2640, "resultado.js"),
    si("¿Anotar en la planilla?", 2880, "={{ Boolean($json.escribir) }}"),
    nodo("Anotar en la planilla", "n8n-nodes-base.httpRequest", 4.2, 3120,
      google("sheets", "POST", `={{ 'https://sheets.googleapis.com/v4/spreadsheets/' + ${config("planilla")} + '/values:batchUpdate' }}`, {
        ...cuerpoJson(`={{ JSON.stringify(${resultado("escribir")}) }}`),
      }),
      // Si falla, la publicación ya salió: no se pierde (la clave la frena) y el Historial lo dice igual.
      { ...reintentar, onError: "continueRegularOutput", credentials: cred.sheets, y: 300 }),
    si("¿Te avisamos?", 3360, `={{ ${resultado("avisar")} }}`),
    nodo("Avisarte", "n8n-nodes-base.gmail", 2.1, 3600,
      mail(`={{ ${config("emailAviso")} }}`, `={{ ${resultado("asunto")} }}`, `={{ ${resultado("texto")} }}`),
      { ...reintentar, onError: "continueRegularOutput", credentials: cred.gmail, y: 300 }),
    si("¿Pasó algo?", 3840, `={{ ${resultado("hayNovedades")} }}`),
    nodoHistorial(nodo, 4080, {}, {
      resultado: `={{ ${resultado("resultado")} }}`,
      detalle: `={{ ${resultado("detalle")} }}`,
      claves: `={{ ${resultado("claves")} }}`,
      cuenta_vencida: `={{ ${resultado("cuentaVencida")} }}`,
    }),
  );

  const connections = {
    "Cada 15 minutos": salidas(a("Datos de la configuración")),
    "Ejecutar ahora": salidas(a("Datos de la configuración")),
  };
  enCadena(connections, ["Datos de la configuración", "Planilla a leer", "Leer las planillas", "Qué publicar", "¿Hay algo para hacer?"]);
  const ultimo = publicar[publicar.length - 1].name;
  Object.assign(connections, {
    // IF: salida 0 = sí, salida 1 = no (nada para hacer: termina sin Historial).
    "¿Hay algo para hacer?": salidas(a("Filtrar los ya hechos"), []),
    // Dos ramas: la de arriba (revisar imágenes) corre antes que la de abajo (publicar).
    "Filtrar los ya hechos": salidas(a("Imágenes a revisar", "Para publicar")),
    "Imágenes a revisar": salidas(a("Revisar la imagen")),
    "Para publicar": salidas(a("¿Hay para publicar?")),
    "¿Hay para publicar?": salidas(a(publicar[0].name), a("Resultado")),
    ...(instagram ? { "Crear la publicación": salidas(a("Publicar")) } : {}),
    [ultimo]: salidas(a("Resultado")),
    "Resultado": salidas(a("¿Anotar en la planilla?")),
    "¿Anotar en la planilla?": salidas(a("Anotar en la planilla"), a("¿Te avisamos?")),
    "Anotar en la planilla": salidas(a("¿Te avisamos?")),
    "¿Te avisamos?": salidas(a("Avisarte"), a("¿Pasó algo?")),
    "Avisarte": salidas(a("¿Pasó algo?")),
    "¿Pasó algo?": salidas(a("Registrar en el historial"), []),
  });

  escribirPlantilla(destino, nombre, nodos, connections);
}
