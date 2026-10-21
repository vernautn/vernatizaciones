import "server-only";
import { ErrorMotor, n8n, type CredencialN8n } from "./cliente";

/*
  Credenciales de Google de cada empresa en n8n: una para Google Sheets y otra
  para Gmail (cada nodo de n8n pide su tipo), las dos con los mismos tokens.
  n8n las guarda cifradas y renueva el token solo cuando vence.
*/

const TIPOS = { sheets: "googleSheetsOAuth2Api", gmail: "gmailOAuth2" } as const;
const NOMBRES = { sheets: "Google Sheets", gmail: "Gmail" } as const;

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

/** Borra las credenciales (al desconectar). Si ya no existen en n8n, no pasa nada. */
export async function borrarCredencialesGoogle(ids: (string | null)[]) {
  for (const id of ids) {
    if (!id) continue;
    try {
      await n8n.borrarCredencial(id);
    } catch (e) {
      if (!(e instanceof ErrorMotor && e.estado === 404)) throw e;
    }
  }
}
