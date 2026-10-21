import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/servidor";

export type Contexto = { usuarioId: string; email: string; empresaId: string };

/** El usuario de la sesión y su empresa. null si no hay sesión o todavía no creó la empresa. */
export async function contexto(): Promise<Contexto | null> {
  const supabase = await supabaseServidor();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("empresa_id")
    .eq("id", claims.sub)
    .maybeSingle();
  if (!perfil) return null;
  return {
    usuarioId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    empresaId: perfil.empresa_id,
  };
}

/** Para que en n8n se sepa de qué empresa es cada workflow o credencial. */
export async function nombreEmpresa(empresaId: string) {
  const { data } = await supabaseAdmin()
    .from("empresas")
    .select("nombre")
    .eq("id", empresaId)
    .maybeSingle();
  return data?.nombre ?? "Empresa";
}
