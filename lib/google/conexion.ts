import "server-only";
import { nombreEmpresa, type Contexto } from "@/lib/datos/contexto";
import { borrarCredencialesGoogle, guardarCredencialesGoogle } from "@/lib/n8n/credenciales";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { datosCredencialN8n, googleConfigurado, type TokensGoogle } from "./oauth";

export interface ConexionGoogleServidor {
  conectada: boolean;
  credencialSheets: string | null;
  credencialGmail: string | null;
}

export async function leerConexionGoogle(empresaId: string): Promise<ConexionGoogleServidor> {
  const { data } = await supabaseAdmin()
    .from("conexiones")
    .select("conectada, n8n_credencial_sheets, n8n_credencial_gmail")
    .eq("empresa_id", empresaId)
    .eq("proveedor", "google")
    .maybeSingle();
  return {
    conectada: Boolean(data?.conectada),
    credencialSheets: data?.n8n_credencial_sheets ?? null,
    credencialGmail: data?.n8n_credencial_gmail ?? null,
  };
}

/**
 * Si las automatizaciones pueden usar Google. Con OAuth configurado, una
 * conexión simulada de la etapa 2 (sin credenciales en n8n) no alcanza.
 */
export function googleUsable(c: ConexionGoogleServidor) {
  return c.conectada && (!googleConfigurado || Boolean(c.credencialSheets && c.credencialGmail));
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
    datos: (tipo) => datosCredencialN8n(tokens, tipo),
    previas: { sheets: previa.credencialSheets, gmail: previa.credencialGmail },
  });

  const { error } = await supabaseAdmin().from("conexiones").upsert({
    empresa_id: ctx.empresaId,
    proveedor: "google",
    conectada: true,
    email: email ?? ctx.email,
    conectada_el: new Date().toISOString(),
    n8n_credencial_sheets: ids.sheets,
    n8n_credencial_gmail: ids.gmail,
  });
  if (error) {
    // Las credenciales nuevas quedarían huérfanas en n8n.
    const nuevas = [ids.sheets, ids.gmail].filter(
      (id) => id !== previa.credencialSheets && id !== previa.credencialGmail,
    );
    await borrarCredencialesGoogle(nuevas).catch((e) => console.error("guardarConexionGoogle (limpiar)", e));
    throw error;
  }
}
