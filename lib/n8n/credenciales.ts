import "server-only";
import { ErrorMotor, n8n, type CredencialN8n } from "./cliente";

/*
  Credenciales de cada empresa en n8n. De Google, una para Google Sheets, otra
  para Gmail, otra para Drive y otra para Calendar (cada nodo de n8n pide su
  tipo), las cuatro con los mismos tokens; de Mercado Pago, una OAuth2
  genérica. n8n las guarda cifradas y renueva el token cuando vence. Los
  nombres los usa lib/n8n/errores.ts para saber qué cuenta se desconectó.
*/

const TIPOS = {
  sheets: "googleSheetsOAuth2Api",
  gmail: "gmailOAuth2",
  drive: "googleDriveOAuth2Api",
  calendar: "googleCalendarOAuth2Api",
} as const;
const NOMBRES = { sheets: "Google Sheets", gmail: "Gmail", drive: "Google Drive", calendar: "Google Calendar" } as const;

export type TipoCredencialGoogle = keyof typeof TIPOS;
export type CredencialesGoogle = Record<TipoCredencialGoogle, string>;

/** Actualiza la credencial si ya existe (así los workflows no cambian) o la crea. */
async function guardar(credencial: CredencialN8n, idPrevio: string | null) {
  if (idPrevio) {
    try {
      await n8n.actualizarCredencial(idPrevio, credencial);
      return idPrevio;
    } catch (e) {
      if (!(e instanceof ErrorMotor && e.estado === 404)) throw e;
    }
  }
  return (await n8n.crearCredencial(credencial)).id;
}

export async function guardarCredencialesGoogle(opciones: {
  empresa: string;
  empresaId: string;
  datos: (tipo: TipoCredencialGoogle) => Record<string, unknown>;
  previas: Record<TipoCredencialGoogle, string | null>;
}): Promise<CredencialesGoogle> {
  const ids = {} as CredencialesGoogle;
  for (const tipo of Object.keys(TIPOS) as TipoCredencialGoogle[]) {
    ids[tipo] = await guardar(
      {
        name: `${NOMBRES[tipo]} · ${opciones.empresa} · ${opciones.empresaId.slice(0, 8)}`,
        type: TIPOS[tipo],
        data: opciones.datos(tipo),
      },
      opciones.previas[tipo],
    );
  }
  return ids;
}

export async function guardarCredencialMercadoPago(opciones: {
  empresa: string;
  empresaId: string;
  datos: Record<string, unknown>;
  previa: string | null;
}) {
  return guardar(
    {
      name: `Mercado Pago · ${opciones.empresa} · ${opciones.empresaId.slice(0, 8)}`,
      type: "oAuth2Api",
      data: opciones.datos,
    },
    opciones.previa,
  );
}

/** La cuenta de Mercado Libre de la empresa: OAuth2 genérica, que n8n renueva sola (el token dura 6 horas). */
export async function guardarCredencialMercadoLibre(opciones: {
  empresa: string;
  empresaId: string;
  datos: Record<string, unknown>;
  previa: string | null;
}) {
  return guardar(
    {
      name: `Mercado Libre · ${opciones.empresa} · ${opciones.empresaId.slice(0, 8)}`,
      type: "oAuth2Api",
      data: opciones.datos,
    },
    opciones.previa,
  );
}

/** El token de WhatsApp de la empresa, que solo se puede usar contra la API de Meta. */
export async function guardarCredencialWhatsApp(opciones: {
  empresa: string;
  empresaId: string;
  token: string;
  previa: string | null;
}) {
  return guardar(
    {
      name: `WhatsApp · ${opciones.empresa} · ${opciones.empresaId.slice(0, 8)}`,
      type: "httpHeaderAuth",
      data: {
        name: "Authorization",
        value: `Bearer ${opciones.token}`,
        allowedHttpRequestDomains: "domains",
        allowedDomains: "graph.facebook.com",
      },
    },
    opciones.previa,
  );
}

/**
 * El permiso de Instagram de la empresa: el token de la página de Facebook
 * vinculada a la cuenta (inicio de sesión de Facebook; no vence). Va como
 * parámetro access_token y solo sirve contra la Graph API. Con previa se
 * actualiza el token sin cambiar la credencial.
 */
export async function guardarCredencialInstagram(opciones: {
  empresa: string;
  empresaId: string;
  token: string;
  previa: string | null;
}) {
  return guardar(
    {
      name: `Instagram · ${opciones.empresa} · ${opciones.empresaId.slice(0, 8)}`,
      type: "httpQueryAuth",
      data: {
        name: "access_token",
        value: opciones.token,
        allowedHttpRequestDomains: "domains",
        allowedDomains: "graph.facebook.com",
      },
    },
    opciones.previa,
  );
}

/**
 * El token de la página de Facebook de la empresa (Messenger). Va como
 * parámetro access_token y solo sirve contra la Graph API. Sale de un permiso
 * largo: no vence mientras la persona no lo revoque.
 */
export async function guardarCredencialMessenger(opciones: {
  empresa: string;
  empresaId: string;
  token: string;
  previa: string | null;
}) {
  return guardar(
    {
      name: `Facebook · ${opciones.empresa} · ${opciones.empresaId.slice(0, 8)}`,
      type: "httpQueryAuth",
      data: {
        name: "access_token",
        value: opciones.token,
        allowedHttpRequestDomains: "domains",
        allowedDomains: "graph.facebook.com",
      },
    },
    opciones.previa,
  );
}

/*
  Credencial compartida con la clave de la API de Gemini, para los pasos con
  IA de las plantillas. Solo se puede usar contra la API de Gemini. Se crea la
  primera vez que hace falta y se actualiza una vez por proceso, por si cambió
  la clave.
*/
const NOMBRE_IA = "vernatizaciones · IA (Gemini)";
let idIA: Promise<string> | null = null;

export function credencialIA(clave: string) {
  idIA ??= (async () => {
    const { data } = await n8n.listarCredenciales();
    const existente = data.find((c) => c.name === NOMBRE_IA && c.type === "httpHeaderAuth");
    return guardar(
      {
        name: NOMBRE_IA,
        type: "httpHeaderAuth",
        data: {
          name: "x-goog-api-key",
          value: clave,
          allowedHttpRequestDomains: "domains",
          allowedDomains: "generativelanguage.googleapis.com",
        },
      },
      existente?.id ?? null,
    );
  })().catch((e) => {
    idIA = null;
    throw e;
  });
  return idIA;
}

/*
  Credencial compartida con el secreto de la web (N8N_CALLBACK_SECRET) como
  encabezado x-vz-secreto. Los webhooks que hacen algo delicado (devolver un
  pago) la exigen: n8n rechaza el pedido si no lo trae, aunque alguien
  conociera el link. La web lo manda en todas sus llamadas (lib/n8n/motor.ts).
*/
const NOMBRE_WEB = "vernatizaciones · llamadas de la web";
let idWeb: Promise<string> | null = null;

export function credencialWeb(secreto: string) {
  idWeb ??= (async () => {
    const { data } = await n8n.listarCredenciales();
    const existente = data.find((c) => c.name === NOMBRE_WEB && c.type === "httpHeaderAuth");
    return guardar({ name: NOMBRE_WEB, type: "httpHeaderAuth", data: { name: "x-vz-secreto", value: secreto } }, existente?.id ?? null);
  })().catch((e) => {
    idWeb = null;
    throw e;
  });
  return idWeb;
}

/** Borra las credenciales (al desconectar). Si ya no existen en n8n, no pasa nada. */
export async function borrarCredenciales(ids: (string | null)[]) {
  for (const id of ids) {
    if (!id) continue;
    try {
      await n8n.borrarCredencial(id);
    } catch (e) {
      if (!(e instanceof ErrorMotor && e.estado === 404)) throw e;
    }
  }
}
