import "server-only";
import { anotarActividad } from "@/lib/datos/actividad";
import { nombreEmpresa, type Contexto } from "@/lib/datos/contexto";
import { borrarCredenciales, guardarCredencialInstagram } from "@/lib/n8n/credenciales";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { CuentaInstagram } from "./oauth";

export interface ConexionInstagramServidor {
  conectada: boolean;
  credencial: string | null;
  /** Id de la cuenta profesional de Instagram. */
  cuentaId: string | null;
}

export async function leerConexionInstagram(empresaId: string): Promise<ConexionInstagramServidor> {
  const { data } = await supabaseAdmin()
    .from("conexiones")
    .select("conectada, n8n_credencial, cuenta_id")
    .eq("empresa_id", empresaId)
    .eq("proveedor", "instagram")
    .maybeSingle();
  return {
    conectada: Boolean(data?.conectada),
    credencial: data?.n8n_credencial ?? null,
    cuentaId: data?.cuenta_id ?? null,
  };
}

export function instagramUsable(c: ConexionInstagramServidor) {
  return c.conectada && Boolean(c.credencial && c.cuentaId);
}

/** Guarda la cuenta que la empresa acaba de autorizar: credencial en n8n y estado en la base. */
export async function guardarConexionInstagram(ctx: Contexto, cuenta: CuentaInstagram) {
  const previa = await leerConexionInstagram(ctx.empresaId);
  const credencial = await guardarCredencialInstagram({
    empresa: await nombreEmpresa(ctx.empresaId),
    empresaId: ctx.empresaId,
    token: cuenta.token,
    previa: previa.credencial,
  });

  const { error } = await supabaseAdmin().from("conexiones").upsert({
    empresa_id: ctx.empresaId,
    proveedor: "instagram",
    conectada: true,
    email: cuenta.usuario ? `@${cuenta.usuario}` : null,
    cuenta_id: cuenta.cuentaId,
    conectada_el: new Date().toISOString(),
    vencida_el: null,
    permisos: cuenta.permisos.join(" "),
    n8n_credencial: credencial,
  });
  if (error) {
    // La credencial nueva quedaría huérfana en n8n.
    if (credencial !== previa.credencial) {
      await borrarCredenciales([credencial]).catch((e) => console.error("guardarConexionInstagram (limpiar)", e));
    }
    // 23505: esa cuenta ya está conectada en otra empresa.
    throw error;
  }
  await anotarActividad(ctx, "conecto", `Conectó la cuenta de Instagram${cuenta.usuario ? ` @${cuenta.usuario}` : ""}.`);
}
