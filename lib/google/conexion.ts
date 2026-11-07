import "server-only";
import { anotarActividad } from "@/lib/datos/actividad";
import { nombreEmpresa, type Contexto } from "@/lib/datos/contexto";
import { borrarCredenciales, guardarCredencialesGoogle } from "@/lib/n8n/credenciales";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { datosCredencialN8n, googleConfigurado, type TokensGoogle } from "./oauth";
import { faltanParaAutomatizacion, separarPermisos } from "./permisos";

export interface ConexionGoogleServidor {
  conectada: boolean;
  /** Scopes que dio la empresa. */
  permisos: string[];
  credencialSheets: string | null;
  credencialGmail: string | null;
  credencialDrive: string | null;
  credencialCalendar: string | null;
}

export async function leerConexionGoogle(empresaId: string): Promise<ConexionGoogleServidor> {
  const { data } = await supabaseAdmin()
    .from("conexiones")
    .select("conectada, permisos, n8n_credencial_sheets, n8n_credencial_gmail, n8n_credencial_drive, n8n_credencial_calendar")
    .eq("empresa_id", empresaId)
    .eq("proveedor", "google")
    .maybeSingle();
  return {
    conectada: Boolean(data?.conectada),
    permisos: separarPermisos(data?.permisos),
    credencialSheets: data?.n8n_credencial_sheets ?? null,
    credencialGmail: data?.n8n_credencial_gmail ?? null,
    credencialDrive: data?.n8n_credencial_drive ?? null,
    credencialCalendar: data?.n8n_credencial_calendar ?? null,
  };
}

/**
 * Si las automatizaciones pueden usar Google. Con OAuth configurado, una
 * conexión simulada de la etapa 2 (sin credenciales en n8n) no alcanza.
 */
export function googleUsable(c: ConexionGoogleServidor) {
  return c.conectada && (!googleConfigurado || Boolean(c.credencialSheets && c.credencialGmail));
}

/** Qué le falta a la empresa en Google para usar esta automatización (null si nada). */
export function faltaEnGoogle(c: ConexionGoogleServidor, slug: string): "conexion" | "permisos" | null {
  if (!googleUsable(c)) return "conexion";
  if (!googleConfigurado) return null;
  if (faltanParaAutomatizacion(c.permisos, slug).length > 0) return "permisos";
  return null;
}

/** Guarda la cuenta que la empresa acaba de autorizar: credenciales en n8n y estado en la base. */
export async function guardarConexionGoogle(
  ctx: Contexto,
  { tokens, email }: { tokens: TokensGoogle; email: string | null },
) {
  const previa = await leerConexionGoogle(ctx.empresaId);
  const ids = await guardarCredencialesGoogle({
    empresa: await nombreEmpresa(ctx.empresaId),
    empresaId: ctx.empresaId,
    datos: () => datosCredencialN8n(tokens),
    previas: {
      sheets: previa.credencialSheets,
      gmail: previa.credencialGmail,
      drive: previa.credencialDrive,
      calendar: previa.credencialCalendar,
    },
  });

  const { error } = await supabaseAdmin().from("conexiones").upsert({
    empresa_id: ctx.empresaId,
    proveedor: "google",
    conectada: true,
    email: email ?? ctx.email,
    conectada_el: new Date().toISOString(),
    permisos: separarPermisos(tokens.scope).join(" "),
    n8n_credencial_sheets: ids.sheets,
    n8n_credencial_gmail: ids.gmail,
    n8n_credencial_drive: ids.drive,
    n8n_credencial_calendar: ids.calendar,
    vencida_el: null,
  });
  if (error) {
    // Las credenciales nuevas quedarían huérfanas en n8n.
    const anteriores = new Set([
      previa.credencialSheets,
      previa.credencialGmail,
      previa.credencialDrive,
      previa.credencialCalendar,
    ]);
    const nuevas = Object.values(ids).filter((id) => !anteriores.has(id));
    await borrarCredenciales(nuevas).catch((e) => console.error("guardarConexionGoogle (limpiar)", e));
    throw error;
  }
  await anotarActividad(ctx, "conecto", `Conectó la cuenta de Google ${email ?? ctx.email} (o le dio más permisos).`);
}
